-- Admins added from the admin panel (on top of the ADMIN_EMAILS variable).
CREATE TABLE "Admin" (
    "email" TEXT NOT NULL,
    "addedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("email")
);
