import { diskStorage } from 'multer';
import * as fs from 'fs';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const createMulterMiddleware = (): MulterOptions => {

  const uploadsFolder = "uploads";
  if (!fs.existsSync(uploadsFolder)) {
    fs.mkdirSync(uploadsFolder);
  }

  // Configure Multer storage
  const storage = diskStorage({
    destination: uploadsFolder,
    filename: function(req, file, cb) {
      cb(null, new Date().toISOString() + file.originalname);
    }
  });

  return{ 
    storage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB file size limitation
  };
};

const uploadMiddleware = createMulterMiddleware();

export { uploadMiddleware };