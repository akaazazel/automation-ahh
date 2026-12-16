-- CreateTable
CREATE TABLE "TunnelConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "provider" TEXT NOT NULL DEFAULT 'none',
    "autoStart" BOOLEAN NOT NULL DEFAULT true,
    "webhookBaseUrl" TEXT,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TunnelConfig_pkey" PRIMARY KEY ("id")
);
