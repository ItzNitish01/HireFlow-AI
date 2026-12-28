# AWS Production Deployment Architecture

## Recommended Topology

- **Frontend (`apps/web`)**: AWS ECS Fargate behind an Application Load Balancer (ALB) or AWS Amplify Hosting, served via CloudFront.
- **Backend API (`apps/api`)**: AWS ECS Fargate service in private subnets, scaled via CPU/memory target tracking, with `API_PORT=4000` behind ALB `/api/*`.
- **AI Service (`apps/ai-service`)**: Internal ECS Fargate service using AWS Cloud Map (`http://ai-service.hireflow.local:8000`) with security groups allowing ingress *only* from the `api` ECS security group.
- **Database**: Amazon RDS for PostgreSQL 16 with `pgvector` extension enabled, automated backups, and Multi-AZ in production.
- **Cache & Queues**: Amazon ElastiCache for Redis (TLS enabled) powering BullMQ workers.
- **Object Storage**: Amazon S3 private bucket (`BlockPublicAccess` enabled) with IAM task role permissions and short-lived presigned URLs.
- **Secrets**: AWS Secrets Manager injected into ECS task definitions (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `AI_SERVICE_SECRET`, `LLM_API_KEY`).

## Production Checklist

1. Set `NODE_ENV=production` and `COOKIE_SECURE=true`.
2. Rotate `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `AI_SERVICE_SECRET` to 64+ character random secrets.
3. Run `npx prisma migrate deploy` as a pre-deploy ECS task before rolling out new API containers.
4. Never run `prisma/seed.ts` in production.
