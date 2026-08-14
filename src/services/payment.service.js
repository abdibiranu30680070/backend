import prisma from '../config/database.js';
import { orderService } from './order.service.js';

export const paymentService = {
  async initiate(orderId, provider = 'manual') {
    const order = await prisma.order.findUnique({ where: { id: Number(orderId) } });
    if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });

    const payment = await prisma.payment.create({
      data: {
        orderId: Number(orderId),
        amount: order.totalAmount,
        provider,
        status: 'PENDING',
      },
    });

    return payment;
  },

  async confirm(paymentId) {
    const payment = await prisma.payment.update({
      where: { id: Number(paymentId) },
      data: { status: 'COMPLETED' },
    });

    await orderService.confirmPayment(payment.orderId);
    return payment;
  },

  async getByOrder(orderId) {
    return prisma.payment.findUnique({ where: { orderId: Number(orderId) } });
  },
};
