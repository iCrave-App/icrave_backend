import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { Model } from 'mongoose';
import { UserDocument } from 'src/users/schemas/user.schema';
import { CreateFlashCravingDto, GetFlashCravingsDto, RespondFlashCravingDto } from '../dto/flash-craving.dto';
import { FlashCraving, FlashCravingDocument, FlashCravingStatus } from '../schemas/flash-craving.schema';
import { NotificationsService } from 'src/notifications/notifications.service';
import { NotificationType } from 'src/notifications/enums/notification-type.enum';
import { convertToObjectId } from 'src/common/helpers/helpers';
import { UsersService } from 'src/users/services/users.service';

@Injectable()
export class FlashCravingService {
  private readonly logger = new Logger(FlashCravingService.name);

  constructor(
    @InjectModel(FlashCraving.name)
    private readonly flashCravingModel: Model<FlashCravingDocument>,
    private readonly notificationService: NotificationsService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * Helper function to calculate distance between two coordinates in km (Haversine formula)
   */
  private calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(1));
  }

  /**
   * Post a new 24h flash craving
   */
  async createCraving(user: UserDocument, dto: CreateFlashCravingDto): Promise<any> {
    try {
      const coordinates: [number, number] = [
        dto.longitude ?? user.location?.coordinates?.[0] ?? 0,
        dto.latitude ?? user.location?.coordinates?.[1] ?? 0,
      ];

      const locationName = dto.locationName || user.address || 'Nearby';
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

      const craving = await this.flashCravingModel.create({
        userId: user._id,
        cravingText: dto.cravingText,
        category: dto.category || 'food',
        locationName,
        location: {
          type: 'Point',
          coordinates,
        },
        expiresAt,
        status: FlashCravingStatus.ACTIVE,
        responses: [],
        responseCount: 0,
      });

      return {
        _id: craving._id,
        cravingText: craving.cravingText,
        category: craving.category,
        locationName: craving.locationName,
        expiresAt: craving.expiresAt,
        status: craving.status,
        createdAt: (craving as any).createdAt,
      };
    } catch (error) {
      this.logger.error(`Failed to create flash craving: ${error.message}`);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Get active 24h flash cravings feed
   */
  async getFeed(user: UserDocument, dto: GetFlashCravingsDto): Promise<any> {
    try {
      const now = new Date();
      const query: any = {
        status: FlashCravingStatus.ACTIVE,
        expiresAt: { $gt: now },
      };

      if (dto.category && dto.category !== 'all') {
        query.category = dto.category.toLowerCase();
      }

      const userLat = dto.latitude ?? user.location?.coordinates?.[1];
      const userLon = dto.longitude ?? user.location?.coordinates?.[0];

      const page = dto.page ? Number(dto.page) : 1;
      const limit = dto.limit ? Number(dto.limit) : 30;
      const skip = (page - 1) * limit;

      const [cravings, total] = await Promise.all([
        this.flashCravingModel
          .find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('userId', 'firstName lastName pictures verificationSelfie dob gender address location agoraUsername')
          .exec(),
        this.flashCravingModel.countDocuments(query).exec(),
      ]);

      const formatted = cravings.map(craving => {
        const author = craving.userId as any;
        const authorCoords = author?.location?.coordinates || craving.location?.coordinates;
        let distanceKm: number | null = null;

        if (userLat != null && userLon != null && authorCoords && authorCoords.length === 2) {
          const aLon = authorCoords[0];
          const aLat = authorCoords[1];
          if (aLat !== 0 || aLon !== 0) {
            distanceKm = this.calculateDistanceKm(userLat, userLon, aLat, aLon);
          }
        }

        const remainingMs = Math.max(0, new Date(craving.expiresAt).getTime() - Date.now());
        const remainingHours = Math.floor(remainingMs / (1000 * 60 * 60));
        const remainingMins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));

        const isMyCraving = author?._id?.toString() === user._id.toString();
        const hasResponded = craving.responses.some(r => r.userId.toString() === user._id.toString());

        const age = author?.dob
          ? new Date().getFullYear() - new Date(author.dob).getFullYear()
          : 25;

        return {
          _id: craving._id,
          cravingText: craving.cravingText,
          category: craving.category,
          locationName: craving.locationName || author?.address || 'Nearby',
          expiresAt: craving.expiresAt,
          remainingSeconds: Math.floor(remainingMs / 1000),
          remainingTimeFormatted: `${remainingHours}h ${remainingMins}m left`,
          distanceKm,
          distanceFormatted: distanceKm != null ? `${distanceKm} km away` : 'Nearby',
          responseCount: craving.responseCount || craving.responses.length,
          isMyCraving,
          hasResponded,
          createdAt: (craving as any).createdAt,
          user: {
            _id: author?._id,
            firstName: author?.firstName || 'Craver',
            avatar: author?.pictures?.[0]?.url || author?.verificationSelfie || '',
            age,
            gender: author?.gender,
            address: author?.address,
            agoraUsername: author?.agoraUsername || '',
          },
        };
      });

      return {
        data: formatted,
        metadata: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to get flash cravings feed: ${error.message}`);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Get user's own cravings (active and past)
   */
  async getMyCravings(user: UserDocument): Promise<any[]> {
    try {
      const cravings = await this.flashCravingModel
        .find({ userId: user._id })
        .sort({ createdAt: -1 })
        .populate('responses.userId', 'firstName pictures verificationSelfie')
        .exec();

      return cravings.map(c => {
        const remainingMs = Math.max(0, new Date(c.expiresAt).getTime() - Date.now());
        return {
          _id: c._id,
          cravingText: c.cravingText,
          category: c.category,
          locationName: c.locationName,
          expiresAt: c.expiresAt,
          status: c.expiresAt < new Date() ? 'expired' : c.status,
          responseCount: c.responseCount,
          responses: c.responses,
          remainingSeconds: Math.floor(remainingMs / 1000),
          createdAt: (c as any).createdAt,
        };
      });
    } catch (error) {
      this.logger.error(`Failed to get my cravings: ${error.message}`);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Respond to a craving: "I Crave This Too!"
   */
  async respondToCraving(user: UserDocument, cravingId: string, dto: RespondFlashCravingDto): Promise<any> {
    try {
      const craving = await this.flashCravingModel
        .findById(convertToObjectId(cravingId))
        .populate('userId', 'firstName pictures verificationSelfie agoraUsername')
        .exec();

      if (!craving) {
        throw new NotFoundException('Flash craving not found');
      }

      if (craving.status !== FlashCravingStatus.ACTIVE || craving.expiresAt < new Date()) {
        throw new BadRequestException('This flash craving has expired');
      }

      const author = craving.userId as any;
      if (author._id.toString() === user._id.toString()) {
        throw new BadRequestException('You cannot respond to your own craving');
      }

      const existingResponse = craving.responses.find(
        r => r.userId.toString() === user._id.toString()
      );

      const message = dto.message || 'I Crave This Too! 🔥';

      if (!existingResponse) {
        craving.responses.push({
          userId: user._id,
          message,
          createdAt: new Date(),
        } as any);
        craving.responseCount = craving.responses.length;
        await craving.save();

        // Send push notification to the author
        try {
          await this.notificationService.createNotification({
            userId: author._id.toString(),
            title: '🔥 Someone craves what you crave!',
            content: `${user.firstName} wants to join your craving: "${craving.cravingText.slice(0, 40)}..."`,
            type: NotificationType.FLASH_CRAVING_RESPONSE,
            entityId: craving._id.toString(),
          });
        } catch (notifErr) {
          this.logger.warn(`Failed to send craving response notification: ${notifErr.message}`);
        }
      }

      let authorAgoraUsername = author?.agoraUsername;
      if (!authorAgoraUsername && author?._id) {
        try {
          const fullAuthor = await this.usersService.findById(author._id.toString());
          authorAgoraUsername = fullAuthor?.agoraUsername || '';
        } catch (e) {
          this.logger.warn(`Could not fetch author agoraUsername: ${e.message}`);
        }
      }

      return {
        status: 'responded',
        message: 'Responded to flash craving successfully!',
        cravingId: craving._id,
        author: {
          _id: author._id,
          firstName: author.firstName,
          avatar: author.pictures?.[0]?.url || author.verificationSelfie || '',
          agoraUsername: authorAgoraUsername || '',
        },
      };
    } catch (error) {
      this.logger.error(`Failed to respond to flash craving: ${error.message}`);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Delete or cancel a craving
   */
  async deleteCraving(user: UserDocument, cravingId: string): Promise<any> {
    try {
      const craving = await this.flashCravingModel.findById(convertToObjectId(cravingId)).exec();
      if (!craving) {
        throw new NotFoundException('Flash craving not found');
      }

      const isAuthor = craving.userId.toString() === user._id.toString();
      const isAdmin = user.accountType === 'admin';

      if (!isAuthor && !isAdmin) {
        throw new ForbiddenException('Unauthorized to delete this craving');
      }

      await this.flashCravingModel.deleteOne({ _id: craving._id });
      return { status: 'deleted', message: 'Flash craving deleted successfully' };
    } catch (error) {
      this.logger.error(`Failed to delete flash craving: ${error.message}`);
      throw new BadRequestException(error.message);
    }
  }

  /**
   * Admin: Get all flash cravings with stats
   */
  async adminGetCravings(page = 1, limit = 50, category?: string, status?: string): Promise<any> {
    try {
      const query: any = {};
      if (category && category !== 'all') {
        query.category = category;
      }
      if (status && status !== 'all') {
        if (status === 'active') {
          query.status = FlashCravingStatus.ACTIVE;
          query.expiresAt = { $gt: new Date() };
        } else if (status === 'expired') {
          query.$or = [{ status: FlashCravingStatus.EXPIRED }, { expiresAt: { $lte: new Date() } }];
        }
      }

      const skip = (page - 1) * limit;

      const [cravings, total, totalActive, totalResponses] = await Promise.all([
        this.flashCravingModel
          .find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('userId', 'firstName lastName email pictures verificationSelfie')
          .populate('responses.userId', 'firstName lastName pictures')
          .exec(),
        this.flashCravingModel.countDocuments(query).exec(),
        this.flashCravingModel.countDocuments({ status: FlashCravingStatus.ACTIVE, expiresAt: { $gt: new Date() } }).exec(),
        this.flashCravingModel.aggregate([
          { $group: { _id: null, total: { $sum: '$responseCount' } } },
        ]),
      ]);

      return {
        cravings,
        stats: {
          total,
          totalActive,
          totalResponses: totalResponses[0]?.total || 0,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      this.logger.error(`Failed to get admin flash cravings: ${error.message}`);
      throw new BadRequestException(error.message);
    }
  }
}
