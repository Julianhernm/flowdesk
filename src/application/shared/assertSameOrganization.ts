import { NotFoundError } from "@shared/errors/AppError";
import { RequestingUser } from "@domain/entities/RequestingUser";

export function assertSameOrganization(
    resourceOrgId: string,
    requestingUser: RequestingUser
): void {
    if (resourceOrgId !== requestingUser.orgId) {
        throw new NotFoundError('Resource')
    }
}