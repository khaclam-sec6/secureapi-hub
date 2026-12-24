import { PrismaClient, WorkspaceRole } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await argon2.hash('DemoPass123', { type: argon2.argon2id });
  const user = await prisma.user.upsert({
    where: { email: 'demo@secureapi.dev' },
    update: {},
    create: { email: 'demo@secureapi.dev', passwordHash, displayName: 'Demo User' },
  });
  const workspace = await prisma.workspace.upsert({
    where: { slug: 'demo-workspace' },
    update: {},
    create: {
      name: 'Demo Workspace',
      slug: 'demo-workspace',
      members: { create: { userId: user.id, role: WorkspaceRole.OWNER } },
    },
  });
  console.log(`Seeded demo user ${user.email} and workspace ${workspace.slug}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
