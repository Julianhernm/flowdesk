import { PrismaClient, Role, TicketPriority, TicketStatus } from "../../../../generated/prisma/client";
import { PrismaPg } from '@prisma/adapter-pg'
import { config } from '../../../shared/config'
import bcrypt from 'bcryptjs'

const connectionString = config.DATABASE_URL

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter })

async function main(): Promise<void> {
    console.log('seeding database...');

    await prisma.auditLog.deleteMany()
    await prisma.attachment.deleteMany()
    await prisma.message.deleteMany()
    await prisma.ticket.deleteMany()
    await prisma.user.deleteMany()
    await prisma.organization.deleteMany()

    const passwordHash = await bcrypt.hash('Password123!', 12)

    //-- Organitation 1: Acme Corp--
    const acme = await prisma.organization.create({
        data: {
            name: 'Acme Corp',
            slug: 'acme-corp',
            plan: 'pro'
        },
    })

    const adminUser = await prisma.user.create({
        data: {
            organizationId: acme.id,
            email: 'admin@acme.com',
            passwordHash,
            name: 'Alice Admin',
            role: Role.admin
        }
    })

    const agentUser = await prisma.user.create({
        data: {
            organizationId: acme.id,
            email: 'agent@acme.com',
            passwordHash,
            name: 'Bob Agent',
            role: Role.agent
        }
    })

    const customerUser = await prisma.user.create({
        data: {
            organizationId: acme.id,
            email: 'custumer@acme.com',
            passwordHash,
            name: 'Carol Custumer',
            role: Role.customer
        }
    })

    //-- Example Ticket ---

    const ticket1 = await prisma.ticket.create({
        data: {
            organizationId: acme.id,
            createdById: customerUser.id,
            title: 'Export to CSV not working',
            description: 'The export button does nothing when I click it',
            status: TicketStatus.open,
            priority: TicketPriority.medium
        }
    })

    const ticket2 = await prisma.ticket.create({
        data: {
            organizationId: acme.id,
            createdById: customerUser.id,
            title: 'Export to CSV not working',
            description: 'The export button does nothing when I click it.',
            status: TicketStatus.open,
            priority: TicketPriority.medium,
        },
    })

    //-- Message of ticket 1 ---

    await prisma.message.create({
        data: {
            ticketId: ticket1.id,
            authorId: customerUser.id,
            content: 'H1 Carol, I am looking into this rigth now.',
            isInternal: false
        }
    })

    await prisma.message.create({
        data: {
            ticketId: ticket1.id,
            authorId: agentUser.id,
            content: 'Note: this seems realted to the JWT expiry bug from last deploy',
            isInternal: true
        }
    })

    //-- Audit log of ticket 1 ---
    await prisma.auditLog.create({
        data: {
            ticketId: ticket1.id,
            actorId: adminUser.id,
            action: 'ticket.assigend',
            previousValue: { assignedToId: null },
            newValue: { assignedToId: agentUser.id }
        }
    })

    await prisma.auditLog.create({
        data: {
            ticketId: ticket1.id,
            actorId: agentUser.id,
            action: 'ticket.status.changed',
            previousValue: { status: 'assigned' },
            newValue: { status: 'in_progress' }
        }
    })

    console.log('seed completed')
    console.log('─────────────────────────────────')
    console.log(`Òrganisation: ${acme.name}`)
    console.log(`Admin: ${adminUser.email}   / ${passwordHash}`)
    console.log(`Agent: ${agentUser.email}   / ${passwordHash}`)
    console.log(`Customer: ${customerUser.email}   / ${passwordHash}`)
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })