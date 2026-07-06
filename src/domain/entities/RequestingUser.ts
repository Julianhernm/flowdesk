import { Role } from "../../../generated/prisma/client";

export interface RequestingUser {
    id: string
    orgId: string
    role: Role
}