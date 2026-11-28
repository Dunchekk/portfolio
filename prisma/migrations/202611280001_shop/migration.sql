-- CreateEnum
CREATE TYPE "ShopOrderStatus" AS ENUM ('AWAITING_PAYMENT', 'PAID', 'CANCELED');

-- CreateEnum
CREATE TYPE "ShopShipmentStatus" AS ENUM ('REGISTERING', 'REGISTERED', 'REVIEW', 'REJECTED');

-- CreateTable
CREATE TABLE "ShopBook" (
    "id" TEXT NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "priceKopecks" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL,
    "weightGrams" INTEGER NOT NULL,
    "lengthCm" INTEGER NOT NULL,
    "widthCm" INTEGER NOT NULL,
    "heightCm" INTEGER NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "coverId" TEXT,
    "coverAlt" VARCHAR(200) NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopBook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopOrder" (
    "id" UUID NOT NULL,
    "sessionHash" CHAR(64) NOT NULL,
    "checkoutKey" UUID NOT NULL,
    "status" "ShopOrderStatus" NOT NULL DEFAULT 'AWAITING_PAYMENT',
    "customerName" VARCHAR(150) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(16) NOT NULL,
    "cityCode" INTEGER NOT NULL,
    "cityName" VARCHAR(200) NOT NULL,
    "pickupCode" VARCHAR(32) NOT NULL,
    "pickupAddress" VARCHAR(500) NOT NULL,
    "cdekTariffCode" INTEGER NOT NULL,
    "originCode" VARCHAR(32) NOT NULL,
    "itemsKopecks" INTEGER NOT NULL,
    "deliveryKopecks" INTEGER NOT NULL,
    "totalKopecks" INTEGER NOT NULL,
    "paymentPayload" JSONB NOT NULL,
    "paymentId" UUID,
    "confirmationUrl" TEXT,
    "paymentAttemptedAt" TIMESTAMP(3),
    "paymentCheckedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopOrderItem" (
    "orderId" UUID NOT NULL,
    "bookId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "priceKopecks" INTEGER NOT NULL,
    "weightGrams" INTEGER NOT NULL,
    "lengthCm" INTEGER NOT NULL,
    "widthCm" INTEGER NOT NULL,
    "heightCm" INTEGER NOT NULL,

    CONSTRAINT "ShopOrderItem_pkey" PRIMARY KEY ("orderId","bookId")
);

-- CreateTable
CREATE TABLE "ShopShipment" (
    "orderId" UUID NOT NULL,
    "status" "ShopShipmentStatus" NOT NULL DEFAULT 'REGISTERING',
    "providerId" UUID,
    "trackingNumber" VARCHAR(24),
    "carrierStatus" VARCHAR(80),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopShipment_pkey" PRIMARY KEY ("orderId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopBook_slug_key" ON "ShopBook"("slug");

-- CreateIndex
CREATE INDEX "ShopBook_published_createdAt_id_idx" ON "ShopBook"("published", "createdAt", "id");

-- CreateIndex
CREATE INDEX "ShopBook_coverId_idx" ON "ShopBook"("coverId");

-- CreateIndex
CREATE UNIQUE INDEX "ShopOrder_paymentId_key" ON "ShopOrder"("paymentId");

-- CreateIndex
CREATE INDEX "ShopOrder_status_createdAt_idx" ON "ShopOrder"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ShopOrder_createdAt_id_idx" ON "ShopOrder"("createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ShopOrder_sessionHash_checkoutKey_key" ON "ShopOrder"("sessionHash", "checkoutKey");

-- CreateIndex
CREATE INDEX "ShopOrderItem_bookId_idx" ON "ShopOrderItem"("bookId");

-- CreateIndex
CREATE UNIQUE INDEX "ShopShipment_providerId_key" ON "ShopShipment"("providerId");

-- AddForeignKey
ALTER TABLE "ShopBook" ADD CONSTRAINT "ShopBook_coverId_fkey" FOREIGN KEY ("coverId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopOrderItem" ADD CONSTRAINT "ShopOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ShopOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopOrderItem" ADD CONSTRAINT "ShopOrderItem_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "ShopBook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopShipment" ADD CONSTRAINT "ShopShipment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ShopOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Inventory, monetary and physical bounds also apply outside the web UI.
ALTER TABLE "ShopBook" ADD CONSTRAINT "ShopBook_valid_values" CHECK (
  "priceKopecks" BETWEEN 100 AND 10000000 AND "stock" >= 0 AND "version" > 0
  AND "weightGrams" BETWEEN 1 AND 30000
  AND "lengthCm" BETWEEN 1 AND 150 AND "widthCm" BETWEEN 1 AND 150 AND "heightCm" BETWEEN 1 AND 150
);

ALTER TABLE "ShopOrder" ADD CONSTRAINT "ShopOrder_valid_totals" CHECK (
  "itemsKopecks" > 0 AND "deliveryKopecks" >= 0
  AND "totalKopecks" = "itemsKopecks" + "deliveryKopecks"
  AND (("status" = 'PAID') = ("paidAt" IS NOT NULL))
  AND ("status" <> 'PAID' OR "paymentId" IS NOT NULL)
);

ALTER TABLE "ShopOrderItem" ADD CONSTRAINT "ShopOrderItem_valid_values" CHECK (
  "quantity" BETWEEN 1 AND 10 AND "priceKopecks" BETWEEN 100 AND 10000000
  AND "weightGrams" BETWEEN 1 AND 30000
  AND "lengthCm" BETWEEN 1 AND 150 AND "widthCm" BETWEEN 1 AND 150 AND "heightCm" BETWEEN 1 AND 150
);
