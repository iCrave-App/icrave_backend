import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('New Features API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('1. Profile Voice Bio & Liveliness Endpoints', () => {
    it('POST /api/v1/users/profile/verify-liveliness should reject unauthorized calls with 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/users/profile/verify-liveliness')
        .expect(401);
    });

    it('POST /api/v1/users/profile/voice-bio should reject unauthorized calls with 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/users/profile/voice-bio')
        .expect(401);
    });
  });

  describe('2. Speed Dating Endpoints', () => {
    it('POST /api/v1/blind-date/speed/queue should reject unauthorized calls with 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/blind-date/speed/queue')
        .expect(401);
    });

    it('POST /api/v1/blind-date/speed/leave should reject unauthorized calls with 401', () => {
      return request(app.getHttpServer())
        .post('/api/v1/blind-date/speed/leave')
        .expect(401);
    });
  });

  describe('3. Chat Room Members Endpoint', () => {
    it('GET /api/v1/chat-rooms/nonexistent-id/members should reject unauthorized calls with 401', () => {
      return request(app.getHttpServer())
        .get('/api/v1/chat-rooms/nonexistent-id/members')
        .expect(401);
    });
  });
});
