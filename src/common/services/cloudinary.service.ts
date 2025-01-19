import { Injectable } from '@nestjs/common';
import { UploadApiErrorResponse, UploadApiResponse, v2 } from 'cloudinary';
import { ConfigService } from '@nestjs/config';
import toStream = require('buffer-to-stream');
import * as fs from 'fs';
import { FileSystemStoredFile } from 'nestjs-form-data';

@Injectable()
export class CloudinaryService {
  constructor(
    configService: ConfigService
  ) {
    v2.config({
      cloud_name: configService.get("cloudinary.cloudName"),
      api_key: configService.get("cloudinary.apiKey"),
      api_secret: configService.get("cloudinary.apiSecret")
    });
  }

  async uploadImage(
    fileName: Express.Multer.File,
  ): Promise<UploadApiResponse | UploadApiErrorResponse> {
    return new Promise((resolve, reject) => {
      const upload = v2.uploader.upload_stream((error, result) => {
        if (error) return reject(error);
        resolve(result);
      });
      toStream(fileName.buffer).pipe(upload);
    });
  }

  async uploadFile(
    file: Express.Multer.File | FileSystemStoredFile, 
  ): Promise<UploadApiResponse | UploadApiErrorResponse> {
    return new Promise((resolve, reject) => {
      v2.uploader.upload(file.path, { resource_type: "auto" }, (error, result) => {
        fs.unlink(file.path, () => {});
        if (error) return reject(error);
        resolve(result);
      });
    });
  }

  async uploadMultipleFiles(files: Array<Express.Multer.File> | FileSystemStoredFile[]) {
    let results = [];
    for (const file of files) {
      const result = await this.uploadFile(file);
      results.push(result.url);
    }
    return results;
  }
}