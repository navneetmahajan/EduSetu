import prisma from "../utils/prisma.js";
import { seedSystemRoles } from "./systemRoles.js";

try {
    await seedSystemRoles();
} finally {
    await prisma.$disconnect();
}
