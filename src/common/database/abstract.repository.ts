import { Logger, NotFoundException } from '@nestjs/common';
import { AggregateOptions, Document, FilterQuery, Model, PipelineStage, ProjectionType, QueryOptions, UpdateQuery } from 'mongoose';
import { IFilterResponse } from '../dto/filter.dto';

export abstract class AbstractRepository<TDocument extends Document> {
  protected abstract readonly logger: Logger;

  constructor(protected readonly model: Model<TDocument>) { }

  async create(data: Partial<TDocument>, session = null): Promise<TDocument> {
    const sessionOption = session ? { session } : {};
    const doc = new this.model(data);
    return await doc.save(sessionOption);
  }

  async save() {
    const doc = new this.model();
    return await doc.save();
  }

  async findOne(filterQuery: FilterQuery<TDocument>, projection: ProjectionType<TDocument> = {}) {
    const document = await this.model.findOne(filterQuery, projection, { lean: true });

    if (!document) {
      this.logger.warn('Document not found with filterQuery', filterQuery);
      throw new NotFoundException('Document not found.');
    }

    return document;
  }

  async findDocument(filterQuery: FilterQuery<TDocument>, projection: ProjectionType<TDocument> = {}) {
    const document = await this.model.findOne(filterQuery, projection);

    if (!document) {
      this.logger.warn('Document not found with filterQuery', filterQuery);
      throw new NotFoundException('Document not found.');
    }

    return document;
  }

  async findDoc(filterQuery: FilterQuery<TDocument>) {
    const document = await this.model.findOne(filterQuery, {}, { lean: true });
    return document;
  }

  async findRawDoc(filterQuery: FilterQuery<TDocument>) {
    const document = await this.model.findOne(filterQuery, {});
    return document;
  }

  async findById(id: string, options: QueryOptions = {}) {
    const document = await this.model.findById(id, {}, options);
    if (!document) {
      this.logger.warn('Document not found with id', id);
      throw new NotFoundException('Document not found.');
    }
    return document;
  }

  async countDocuments(filterQuery: FilterQuery<TDocument> = {}) {
    const count = await this.model.countDocuments(filterQuery);
    return count;
  }

  async findOneAndUpdate(
    filterQuery: FilterQuery<TDocument>,
    update: UpdateQuery<TDocument>,
    session = null
  ) {
    const sessionOption = session ? { session } : {};
    const document = await this.model.findOneAndUpdate(filterQuery, update, {
      lean: true,
      new: true,
      ...sessionOption
    });

    if (!document) {
      this.logger.warn('Document not found with filterQuery', filterQuery);
      throw new NotFoundException('Document not found.');
    }

    return document;
  }

  async updateOne(
    filterQuery: FilterQuery<TDocument>,
    update: UpdateQuery<TDocument>,
    session = null
  ) {
    const sessionOption = session ? { session } : {};
    await this.model.updateOne(filterQuery, update, { ...sessionOption });
  }

  async updateMany(
    filterQuery: FilterQuery<TDocument>,
    update: UpdateQuery<TDocument>,
    session = null
  ) {
    const sessionOption = session ? { session } : {};
     await this.model.updateMany(filterQuery, update, { ...sessionOption });
  }

  async find(filterQuery: FilterQuery<TDocument> = {}, projection: ProjectionType<TDocument> = {}, options: QueryOptions = {}): Promise<TDocument[]> {
    return (await this.model.find(filterQuery, projection, { ...options, lean: true })) as TDocument[];
  }

  async findWithOptions(
    filterQuery: FilterQuery<TDocument> = {}, 
    options: { skip?: number; limit?: number; distinct?: string; sort?: any; populate?: any } = {}
  ): Promise<
    TDocument[] | string[] // Adjust the type to handle the result of `distinct`
  > {
    const { skip, limit, distinct, sort, populate } = options;
  
    if (distinct) {
      return await this.model.distinct(distinct, filterQuery).exec() as string[];
    }
  
    // Otherwise, construct a regular query
    let query = this.model.find(filterQuery);
  
    if (typeof skip === 'number') {
      query = query.skip(skip);
    }
    if (typeof limit === 'number') {
      query = query.limit(limit);
    }
    if (sort) {
      query = query.sort(sort);
    }
    if (populate) {
      query = query.populate(populate);
    }
  
    return await query.exec();
  }

  async findWithDistinct(filterQuery: FilterQuery<TDocument> = {}, distinct: string){  
      return await this.model.distinct(distinct, filterQuery).exec() as string[];
  }

  async findOneAndDelete(filterQuery: FilterQuery<TDocument>) {
    const document = await this.model.findOneAndDelete(filterQuery, { lean: true });
    if (!document) {
      this.logger.warn('Document not found with filterQuery');
      throw new NotFoundException('Document not found.');
    }
  }

  async deleteMany(filterQuery: FilterQuery<TDocument>, session = null) {
    const sessionOption = session ? { session } : {};
    await this.model.deleteMany(filterQuery, { ...sessionOption });
  }

  async insertMany(doc: any) {
    await this.model.insertMany(doc);
  }

  async aggregate(pipeline: PipelineStage[], options: AggregateOptions = {}) {
    return await this.model.aggregate(pipeline, options);
  }

  async aggregateWithPagination(pipeline: PipelineStage[], pagination: IFilterResponse, options: AggregateOptions = {}) {
    const { skip, limit, page }  = pagination;
  
    // Clone the pipeline to avoid modifying the original
    const countPipeline = [...pipeline];
  
    // Add $count stage to get the total number of documents that match the filter criteria
    countPipeline.push({
      $count: "totalCount"
    });
  
    // Perform the count aggregation
    const countResult = await this.model.aggregate(countPipeline).exec();
    const totalCount = countResult.length > 0 ? countResult[0].totalCount : 0;
    const totalPages = Math.ceil(totalCount / limit);
  
    // Add pagination stages to the original pipeline
    pipeline.push(
      { $skip: skip },
      { $limit: limit }
    );
  
    // Perform the aggregation with the modified pipeline
    const data = await this.model.aggregate(pipeline, options).exec();
  
    // Return the data with pagination metadata
    return {
      data,
      metadata: {
        total: totalCount,
        perPage: limit,
        page: page,
        lastPage: totalPages
      }
    };
  }

  async count(filterQuery: FilterQuery<TDocument> = {}) {
    return await this.model.countDocuments(filterQuery);
  }

  async deleteOne(filterQuery: FilterQuery<TDocument>, session = null) {
    const sessionOption = session ? { session } : {};
    await this.model.deleteOne(filterQuery, { ...sessionOption });
  }
}
