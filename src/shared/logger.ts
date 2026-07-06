import winston from "winston"
import { config } from "./config"

const { combine, timestamp, errors, json, colorize, simple } = winston.format;

const developmentFormat = combine(
    colorize(),
    timestamp({ format: 'HH:mm:ss' }),
    errors({ stack: true }),
    simple()
)

const productionFormat = combine(
    timestamp(),
    errors({ stack: true }),
    json()
)

export const logger = winston.createLogger({
    level: config.NODE_ENV === 'development' ? 'info' : 'debug',
    format: config.NODE_ENV === 'production'
        ? productionFormat
        : developmentFormat,
    transports: [
        new winston.transports.Console(),
    ],

    exceptionHandlers: [new winston.transports.Console()],
    rejectionHandlers: [new winston.transports.Console()]
})