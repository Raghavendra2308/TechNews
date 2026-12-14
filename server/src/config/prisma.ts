
import dotenv from 'dotenv';
import { PrismaClient } from '../../generated/prisma/client';

dotenv.config();

const prisma = new PrismaClient();



export const connectDB = async () => {
    try {
        await prisma.$connect();    
        console.log('Connected to the database');
    }   
    catch (error) {
        console.error('Database connection failed', error);
        process.exit(1);
    }
}

export default prisma;