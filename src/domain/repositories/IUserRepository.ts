import { User } from "../../../generated/prisma/client";

export interface IUserRepository {
    findByEmail(organizationId: string, email: string): Promise<User | null>
    findById(id: string): Promise<User | null>
}