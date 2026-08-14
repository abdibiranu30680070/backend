import prisma from '../config/database.js';
import { numberService } from './number.service.js';

export const orderService = {
  /**
   * Create an order from already-reserved numbers.
   * Creates OrderItem records and confirms the price.
   */
  async create({ userId, lotteryId, numbers, paymentMethod }) {
    const lottery = await prisma.lottery.findUnique({ where: { id: Number(lotteryId) } });
    if (!lottery) throw Object.assign(new Error('Lottery not found'), { status: 404 });

    const totalAmount = lottery.price_per_number * numbers.length;

    return prisma.$transaction(async (tx) => {
      // Verify numbers are still reserved by this user
      const slots = await tx.lotteryNumber.findMany({
        where: {
          lottery_id: Number(lotteryId),
          number: { in: numbers },
          user_id: Number(userId),
          status: 'reserved',
        },
      });

      if (slots.length !== numbers.length) {
        throw Object.assign(new Error('Some numbers are no longer reserved by you'), { status: 409 });
      }

      // Create order
      const order = await tx.order.create({
        data: {
          user_id: Number(userId),
          lottery_id: Number(lotteryId),
          total_amount: totalAmount,
          payment_status: 'pending',
          payment_method: paymentMethod || 'manual',
          items: {
            create: slots.map((slot) => ({
              lottery_number_id: slot.id,
              price: lottery.price_per_number,
            })),
          },
        },
        include: { items: true },
      });

      return order;
    });
  },

  /** Get all orders for a user, grouped with number details */
  async getByUser(userId) {
    return prisma.order.findMany({
      where: { user_id: Number(userId) },
      orderBy: { created_at: 'desc' },
      include: {
        lottery: { select: { id: true, title: true, type: true, images: true, status: true } },
        items: {
          include: { lottery_number: { select: { number: true, status: true } } },
        },
      },
    });
  },

  async getById(id) {
    return prisma.order.findUnique({
      where: { id: Number(id) },
      include: {
        user: true,
        lottery: true,
        items: { include: { lottery_number: true } },
      },
    });
  },

  /** Called on payment success webhook */
  async confirmPayment(orderId) {
    const order = await prisma.order.findUnique({
      where: { id: Number(orderId) },
      include: { items: { include: { lottery_number: true } }, lottery: true },
    });
    if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });

    const numbers = order.items.map((i) => i.lottery_number.number);

    await numberService.markSold(order.lottery_id, numbers);

    const updatedOrder = await prisma.order.update({
      where: { id: Number(orderId) },
      data: { payment_status: 'paid' },
      include: {
        user: { select: { full_name: true, phone: true, place: true, telegram_id: true } },
        lottery: { select: { title: true, type: true } },
        items: { include: { lottery_number: { select: { number: true } } } },
      }
    });

    try {
      const { getIo } = await import('../socket.js');
      getIo().emit('new_order', updatedOrder);
    } catch (err) {
      console.error('Failed to emit new_order event:', err.message);
    }

    return updatedOrder;
  },

  /** Save base64 receipt image */
  async saveReceipt(orderId, receiptImage) {
    return prisma.order.update({
      where: { id: Number(orderId) },
      data: { receipt_url: receiptImage },
    });
  },

  /** All orders for admin table */
  async getAllForAdmin({ lotteryId, search, page = 1, limit = 50 } = {}) {
    const where = {};
    if (lotteryId) where.lottery_id = Number(lotteryId);
    if (search) {
      where.user = {
        OR: [
          { full_name: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { full_name: true, phone: true, place: true, telegram_id: true } },
          lottery: { select: { title: true, type: true } },
          items: { include: { lottery_number: { select: { number: true } } } },
        },
      }),
      prisma.order.count({ where }),
    ]);

    return { orders, total, page, limit };
  },

  /** Initialize Chapa Payment */
  async initializeChapaPayment(orderId, returnUrlBase) {
    const order = await prisma.order.findUnique({
      where: { id: Number(orderId) },
      include: { user: true },
    });
    if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });

    const tx_ref = `order-${order.id}-${Date.now()}`;
    const amount = order.total_amount;

    // Use a placeholder email with a standard domain (gmail.com) 
    // because Chapa performs real DNS/MX record validation on the domain!
    const email = `customer${order.id}@gmail.com`;
    const firstName = order.user.full_name?.split(' ')[0] || 'User';
    const lastName = order.user.full_name?.split(' ').slice(1).join(' ') || 'User';

    const response = await fetch('https://api.chapa.co/v1/transaction/initialize', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.CHAPA_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amount.toString(),
        currency: 'ETB',
        email: email,
        first_name: firstName,
        last_name: lastName,
        phone_number: order.user.phone || '',
        tx_ref: tx_ref,
        callback_url: `${process.env.VITE_API_URL || 'http://localhost:3000/api'}/orders/webhook-chapa`, // For webhooks (if exposed publicly)
        return_url: `${returnUrlBase}?tx_ref=${tx_ref}&order_id=${order.id}`, // Back to mini app
        customization: {
          title: 'Lottery Payment',
          description: `Payment for Order ${order.id}`,
        }
      }),
    });

    const data = await response.json();
    if (data.status !== 'success') {
      const errorMessage = typeof data.message === 'object' ? JSON.stringify(data.message) : data.message;
      throw Object.assign(new Error(errorMessage || 'Failed to initialize payment'), { status: 400 });
    }

    // Save the tx_ref to the order to verify later
    await prisma.order.update({
      where: { id: Number(orderId) },
      data: { payment_reference: tx_ref, payment_method: 'chapa' },
    });

    return { checkout_url: data.data.checkout_url };
  },

  /** Verify Chapa Payment */
  async verifyChapaPayment(tx_ref) {
    const order = await prisma.order.findUnique({
      where: { payment_reference: tx_ref },
    });

    if (!order) {
      throw Object.assign(new Error('Order not found for this transaction reference'), { status: 404 });
    }

    if (order.payment_status === 'paid') {
      return { status: 'already_paid', order };
    }

    const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${tx_ref}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${process.env.CHAPA_SECRET_KEY}`,
      },
    });

    const data = await response.json();

    if (data.status === 'success' && data.data.status === 'success') {
      // Payment is fully successful
      const updatedOrder = await this.confirmPayment(order.id);
      return { status: 'success', order: updatedOrder };
    }

    return { status: 'pending_or_failed', data };
  },
};
