import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('SecureAPI Hub (e2e)', () => {
  let app: INestApplication;
  const email = `e2e-${Date.now()}@secureapi.dev`;
  const password = 'E2ePass123';
  let accessToken: string;
  let refreshToken: string;
  let workspaceId: string;
  let apiKey: string;
  let apiKeyId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('health check', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers and logs in', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password, displayName: 'E2E' })
      .expect(201);
    expect(reg.body.accessToken).toBeDefined();
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(201);
    accessToken = login.body.accessToken;
    refreshToken = login.body.refreshToken;
  });

  it('rejects wrong password with generic error', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
    expect(JSON.stringify(res.body)).toContain('Invalid credentials');
  });

  it('creates workspace and API key, key shown once', async () => {
    const ws = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'E2E Workspace' })
      .expect(201);
    workspaceId = ws.body.id;
    const key = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/api-keys`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'e2e-key' })
      .expect(201);
    apiKey = key.body.key;
    apiKeyId = key.body.id;
    expect(apiKey).toMatch(/^sk_live_/);
    const list = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/api-keys`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(JSON.stringify(list.body)).not.toContain(apiKey);
    expect(JSON.stringify(list.body)).not.toContain('keyHash');
  });

  it('gateway rejects invalid key and accepts valid key', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/gateway/any/ping')
      .set('X-API-Key', 'sk_live_invalid')
      .expect(401);
    // No proxy node in this workspace: auth passes, forwarding reports 502.
    await request(app.getHttpServer())
      .get('/api/v1/gateway/any/ping')
      .set('X-API-Key', apiKey)
      .expect(502);
  });

  it('revoked key stops working immediately', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/api-keys/${apiKeyId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/gateway/any/ping')
      .set('X-API-Key', apiKey)
      .expect(401);
  });

  it('refresh rotates and reuse of old token is rejected', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(201);
    expect(res.body.refreshToken).not.toBe(refreshToken);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  it('non-member gets 404 on workspace (no IDOR leak)', async () => {
    const other = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: `other-${Date.now()}@secureapi.dev`, password, displayName: 'Other' })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${other.body.accessToken}`)
      .expect(404);
  });

  it('blocks SSRF proxy targets', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/proxy-nodes`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'evil', targetUrl: 'http://169.254.169.254/latest/meta-data' })
      .expect(400);
  });
});
