-- CreateTable
CREATE TABLE "SignUpRecord" (
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignUpRecord_pkey" PRIMARY KEY ("userId")
);

