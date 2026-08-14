import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const lotteries = [
  {
    title: 'Toyota Vitz 2023',
    description: 'Win a brand new Toyota Vitz 2023 — fully loaded with premium features.',
    type: 'car',
    total_numbers: 1000,
    price_per_number: 50,
    image_url: 'https://images.unsplash.com/photo-1590362891991-f776e747a588?w=800',
    status: 'active',
    draw_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  },
  {
    title: 'Hyundai Tucson 2024',
    description: 'A modern SUV for the whole family. State-of-the-art safety features.',
    type: 'car',
    total_numbers: 500,
    price_per_number: 100,
    image_url: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?w=800',
    status: 'active',
    draw_date: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
  },
  {
    title: 'Luxury Villa Addis Ababa',
    description: 'A 4-bedroom luxury villa in the heart of Addis Ababa.',
    type: 'house',
    total_numbers: 2000,
    price_per_number: 200,
    image_url: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800',
    status: 'active',
    draw_date: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
  },
];

async function main() {
  console.log('🌱 Starting seed...');

  for (const data of lotteries) {
    const existing = await prisma.lottery.findFirst({ where: { title: data.title } });
    if (existing) {
      console.log(`  ⏭  Skipping "${data.title}" (already exists)`);
      continue;
    }

    const lottery = await prisma.lottery.create({ data });

    // Generate number slots in batches of 500
    const BATCH = 500;
    for (let start = 1; start <= lottery.total_numbers; start += BATCH) {
      const end = Math.min(start + BATCH - 1, lottery.total_numbers);
      const rows = [];
      for (let n = start; n <= end; n++) {
        rows.push({ lottery_id: lottery.id, number: n });
      }
      await prisma.lotteryNumber.createMany({ data: rows, skipDuplicates: true });
    }

    console.log(`  ✅ Created "${lottery.title}" with ${lottery.total_numbers} numbers`);
  }

  console.log('🎉 Seed complete!');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
