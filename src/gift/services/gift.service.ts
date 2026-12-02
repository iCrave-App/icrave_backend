import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { Model } from 'mongoose';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { GiftTransaction, GiftTransactionDocument } from '../schemas/gift-transaction.schema';
import { SendGiftDto } from '../dto/send-gift.dto';
import { TopUpCoinsDto } from '../dto/topup-coins.dto';
import { convertToObjectId } from '../../common/helpers/helpers';

export interface IVirtualGiftItem {
  id: string;
  name: string;
  icon: string;
  coins: number;
  category: 'romantic' | 'fun' | 'luxury' | 'vip';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
  animationType: 'pop' | 'float' | 'sparkle' | 'rocket' | 'crown';
}

export interface ICoinPackage {
  id: string;
  coins: number;
  priceUsd: number;
  badge?: string;
  bonusPercentage?: number;
}

@Injectable()
export class GiftService {
  private readonly logger = new Logger(GiftService.name);

  private readonly catalog: IVirtualGiftItem[] = [
    {
      id: 'rose',
      name: 'Single Rose',
      icon: '🌹',
      coins: 10,
      category: 'romantic',
      rarity: 'common',
      description: 'A classic romantic gesture to show interest.',
      animationType: 'pop',
    },
    {
      id: 'coffee',
      name: 'Warm Coffee',
      icon: '☕',
      coins: 25,
      category: 'fun',
      rarity: 'common',
      description: 'Keep the stage conversation energetic & warm.',
      animationType: 'float',
    },
    {
      id: 'sparkles',
      name: 'Sparkler',
      icon: '✨',
      coins: 50,
      category: 'fun',
      rarity: 'common',
      description: 'Bring a sparkle of excitement to the room.',
      animationType: 'sparkle',
    },
    {
      id: 'chocolates',
      name: 'Sweet Chocolates',
      icon: '🍫',
      coins: 100,
      category: 'romantic',
      rarity: 'rare',
      description: 'Delightful treat for someone who caught your ear.',
      animationType: 'pop',
    },
    {
      id: 'champagne',
      name: 'Bubbly Champagne',
      icon: '🍾',
      coins: 200,
      category: 'luxury',
      rarity: 'rare',
      description: 'Toast to a great voice and unforgettable vibe.',
      animationType: 'float',
    },
    {
      id: 'teddy',
      name: 'Cuddle Bear',
      icon: '🧸',
      coins: 350,
      category: 'romantic',
      rarity: 'rare',
      description: 'Soft, affectionate and deeply memorable.',
      animationType: 'pop',
    },
    {
      id: 'diamond',
      name: 'Radiant Diamond',
      icon: '💎',
      coins: 500,
      category: 'luxury',
      rarity: 'epic',
      description: 'Unmistakable luxury reserved for standout cravers.',
      animationType: 'sparkle',
    },
    {
      id: 'sports_car',
      name: 'Sports Car',
      icon: '🏎️',
      coins: 1000,
      category: 'luxury',
      rarity: 'epic',
      description: 'Fast-track to their heart with high-octane luxury.',
      animationType: 'float',
    },
    {
      id: 'crown',
      name: 'Royal Crown',
      icon: '👑',
      coins: 2000,
      category: 'vip',
      rarity: 'legendary',
      description: 'Crown the stage host or your favorite speaker.',
      animationType: 'crown',
    },
    {
      id: 'crave_rocket',
      name: 'Crave Super Rocket',
      icon: '🚀',
      coins: 5000,
      category: 'vip',
      rarity: 'legendary',
      description: 'Blast the whole room into an epic celebration!',
      animationType: 'rocket',
    },
  ];

  private readonly coinPackages: ICoinPackage[] = [
    { id: 'pack_100', coins: 100, priceUsd: 0.99 },
    { id: 'pack_550', coins: 550, priceUsd: 4.99, badge: 'Popular', bonusPercentage: 10 },
    { id: 'pack_1200', coins: 1200, priceUsd: 9.99, badge: 'Best Value', bonusPercentage: 20 },
    { id: 'pack_3500', coins: 3500, priceUsd: 24.99, badge: 'VIP Pack', bonusPercentage: 40 },
  ];

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(GiftTransaction.name) private readonly giftTransactionModel: Model<GiftTransactionDocument>,
  ) {}

  getCatalog(): { gifts: IVirtualGiftItem[]; coinPackages: ICoinPackage[] } {
    return {
      gifts: this.catalog,
      coinPackages: this.coinPackages,
    };
  }

  getCoinPackages(): ICoinPackage[] {
    return this.coinPackages;
  }

  async getWallet(userId: string) {
    const user = await this.userModel.findById(userId).select('coins receivedGiftsCount firstName');
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const recentSent = await this.giftTransactionModel
      .find({ sender: convertToObjectId(userId) })
      .populate('receiver', 'firstName verificationSelfie pictures')
      .sort({ createdAt: -1 })
      .limit(10)
      .exec();

    const recentReceived = await this.giftTransactionModel
      .find({ receiver: convertToObjectId(userId) })
      .populate('sender', 'firstName verificationSelfie pictures')
      .sort({ createdAt: -1 })
      .limit(10)
      .exec();

    return {
      coins: user.coins ?? 200,
      receivedGiftsCount: user.receivedGiftsCount ?? 0,
      recentSent,
      recentReceived,
      coinPackages: this.coinPackages,
    };
  }

  async sendGift(sender: UserDocument, dto: SendGiftDto) {
    const { receiverId, giftId, roomId, message } = dto;

    if (sender._id.toString() === receiverId) {
      throw new BadRequestException('You cannot send a virtual gift to yourself.');
    }

    const gift = this.catalog.find((g) => g.id === giftId);
    if (!gift) {
      throw new NotFoundException(`Gift '${giftId}' not found in catalog.`);
    }

    const senderUser = await this.userModel.findById(sender._id);
    if (!senderUser) {
      throw new NotFoundException('Sender not found.');
    }

    const currentCoins = senderUser.coins ?? 200;
    if (currentCoins < gift.coins) {
      throw new BadRequestException(
        `Insufficient coins. You have ${currentCoins} coins, but this gift requires ${gift.coins} coins. Please top up your wallet.`,
      );
    }

    const receiverUser = await this.userModel.findById(receiverId);
    if (!receiverUser) {
      throw new NotFoundException('Gift recipient not found.');
    }

    // 1. Deduct coins from sender
    senderUser.coins = currentCoins - gift.coins;
    await senderUser.save();

    // 2. Increment receiver gifts count & give 50% coin conversion back to receiver
    const earnedCoins = Math.floor(gift.coins * 0.5);
    receiverUser.coins = (receiverUser.coins ?? 200) + earnedCoins;
    receiverUser.receivedGiftsCount = (receiverUser.receivedGiftsCount ?? 0) + 1;
    await receiverUser.save();

    // 3. Record transaction
    const transaction = await this.giftTransactionModel.create({
      sender: sender._id,
      receiver: receiverUser._id,
      chatRoom: roomId ? convertToObjectId(roomId) : null,
      giftId: gift.id,
      giftName: gift.name,
      giftIcon: gift.icon,
      coins: gift.coins,
      message: message?.trim() || '',
      createdAt: new Date(),
    });

    const populated = await transaction.populate([
      { path: 'sender', select: 'firstName verificationSelfie pictures' },
      { path: 'receiver', select: 'firstName verificationSelfie pictures' },
    ]);

    this.logger.log(
      `🎁 Gift sent: ${sender.firstName} sent ${gift.name} (${gift.coins} coins) to ${receiverUser.firstName}`,
    );

    return {
      success: true,
      remainingCoins: senderUser.coins,
      gift,
      transaction: populated,
      celebrationAnnouncement: `${sender.firstName} sent a ${gift.name} ${gift.icon} to ${receiverUser.firstName}!`,
    };
  }

  async topUpCoins(userId: string, dto: TopUpCoinsDto) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const pack = this.coinPackages.find((p) => p.id === dto.packageId);
    const coinsToAdd = pack ? pack.coins : dto.coins;

    user.coins = (user.coins ?? 200) + coinsToAdd;
    await user.save();

    this.logger.log(`💰 User ${user.firstName} topped up ${coinsToAdd} coins. New balance: ${user.coins}`);

    return {
      success: true,
      coinsAdded: coinsToAdd,
      newBalance: user.coins,
    };
  }

  async getRoomGifts(chatRoomId: string) {
    const gifts = await this.giftTransactionModel
      .find({ chatRoom: convertToObjectId(chatRoomId) })
      .populate('sender', 'firstName verificationSelfie pictures')
      .populate('receiver', 'firstName verificationSelfie pictures')
      .sort({ createdAt: -1 })
      .limit(25)
      .exec();

    return gifts;
  }
}
