import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class StorageService {
  private readonly basePath: string;
  private readonly signingSecret: string;

  constructor(private readonly configService: ConfigService) {
    this.basePath = path.resolve(
      this.configService.get<string>('LOCAL_STORAGE_PATH') ?? './storage',
    );
    this.signingSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ?? 'hireflow-storage-secret';
  }

  async saveResumePdf(file: Express.Multer.File, candidateId: string): Promise<string> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Only PDF files are allowed');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('File size must be 10MB or less');
    }
    // Verify PDF magic header
    if (!file.buffer || file.buffer.subarray(0, 4).toString('utf8') !== '%PDF') {
      throw new BadRequestException('Invalid PDF file signature');
    }

    const storageKey = `resumes/${candidateId}/${randomUUID()}.pdf`;
    const fullPath = path.join(this.basePath, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, file.buffer);
    return storageKey;
  }

  async readFileBuffer(storageKey: string): Promise<Buffer> {
    const fullPath = path.resolve(this.basePath, storageKey);
    if (!fullPath.startsWith(this.basePath)) {
      throw new BadRequestException('Invalid storage path');
    }
    try {
      return await fs.readFile(fullPath);
    } catch {
      throw new NotFoundException('Stored resume file not found');
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    const fullPath = path.resolve(this.basePath, storageKey);
    if (!fullPath.startsWith(this.basePath)) return;
    await fs.unlink(fullPath).catch(() => undefined);
  }

  generateSignedToken(storageKey: string, expiresInSeconds = 300): string {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `${storageKey}:${exp}`;
    const sig = createHmac('sha256', this.signingSecret).update(payload).digest('hex');
    return Buffer.from(`${payload}:${sig}`).toString('base64url');
  }

  verifySignedToken(token: string): string {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const parts = decoded.split(':');
    if (parts.length !== 3) {
      throw new BadRequestException('Invalid download token');
    }
    const [storageKey, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      throw new BadRequestException('Download link has expired');
    }
    const expectedSig = createHmac('sha256', this.signingSecret)
      .update(`${storageKey}:${expStr}`)
      .digest('hex');
    if (sig !== expectedSig) {
      throw new BadRequestException('Invalid download signature');
    }
    return storageKey;
  }
}
