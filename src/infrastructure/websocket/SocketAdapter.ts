import { Server as SocketServer, Socket } from "socket.io";
import { Server as HttpServer } from "http";
import { IRealtimeService } from "@application/shared/IRealtimeService";
import { TokenService } from "@domain/service/TokenService";
import { logger } from "@shared/logger";

const tokenService = new TokenService();


export class SocketAdapter implements IRealtimeService {
    private io: SocketServer;

    constructor(httpServer: HttpServer) {
        this.io = new SocketServer(httpServer, {
            cors: { origin: '*', methods: ['GET', 'POST'] },
            transports: ['websocket', 'polling'],
            path: '/socket.io'
        })

        this.setupMiddleware()
        this.setupHandlers()
        logger.info({ message: 'WebSocket server initialized'})
    }

    // Middleware for authenticat
    private setupMiddleware(): void {
        this.io.use((socket, next) => {
            const token = socket.handshake.auth['token'] as string | undefined;

            if (!token) {
                return next(new Error('Missing authentication token'))
            }

            try {
                const payload = tokenService.verifyAccessToken(token);
                //save the user data in the socket
                socket.data['userId'] = payload.sub;
                socket.data['orgId'] = payload.orgId;
                socket.data['role'] = payload.role;
                next()
            } catch (error) {
                next(new Error('Invalid Token'))
            }
        })
    }

    private setupHandlers(): void {
        this.io.on('connection', (socket: Socket) => {
            const { userId, orgId } = socket.data as {
                userId: string;
                orgId: string;
                role: string;
            }

            logger.info({ message: 'WebSocket connected', userId })

            //Upon connecting, automatically join the organization's room
            void socket.join(`org:${orgId}`)

            // Client can join ticket room
            socket.on('ticket:join', (ticketId: string) => {
                void socket.join(`ticket:${ticketId}`)
                logger.debug({ message: 'Joined ticket room', userId, ticketId })
            })

            // Client can leave the room of a ticket
            socket.on('ticket:leave', (ticketId: string) => {
                void socket.leave(`ticket:${ticketId}`)
                logger.debug({ message: 'Leaved ticket room', userId, ticketId })
            })

            socket.on('disconnect', () => {
                logger.info({ message: 'WebSocket disconnected', userId })
            })
        })
    }

    emitToOrganization(organizationId: string, event: string, data: unknown): void {
        this.io.to(`org:${organizationId}`).emit(event, data)
    }


    emitToTicket(ticketId: string, event: string, data: unknown): void {
        this.io.to(`ticket:${ticketId}`).emit(event, data)
    }

    emitToUser(userId: string, event: string, data: unknown): void {
        this.io.to(`user:${userId}`).emit(event, data)
    }
}