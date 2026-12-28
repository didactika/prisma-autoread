import { PrismaClient } from '@prisma/client';
import { createAutoRead } from '../../../src';

declare const prisma: PrismaClient;

createAutoRead({ model: 'User', delegate: prisma.user });
