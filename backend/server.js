import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { pool } from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change_me';
const APP_ORIGIN = process.env.APP_ORIGIN || 'http://localhost:5500';
const BACKEND_ORIGIN = process.env.BACKEND_ORIGIN || 'http://localhost:3000';
const allowedOrigins = [
  APP_ORIGIN,
  'http://127.0.0.1:5500',
  'http://localhost:5500'
];
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const ADMIN_DEFAULT_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || 'Vet@123';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || `${BACKEND_ORIGIN}/api/auth/google/callback`;

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, true);
    }
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

async function ensureAdminSeed() {
  const { rows } = await pool.query('SELECT id FROM admins WHERE email = $1', [ADMIN_EMAIL]);
  if (rows.length > 0) return;
  const hash = await bcrypt.hash(ADMIN_DEFAULT_PASSWORD, 10);
  await pool.query('INSERT INTO admins (email, password_hash) VALUES ($1, $2)', [ADMIN_EMAIL, hash]);
}

async function ensureSchema() {
  const { rows } = await pool.query(
    "SELECT to_regclass('public.admins') AS exists"
  );
  if (rows[0]?.exists) return;
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  await pool.query(sql);
}

// Seed starter content if tables are empty to show full UI immediately.
const seedData = {
  diseases: [
    {
      animal: 'Cow',
      name: 'Mastitis',
      image: null,
      symptoms: 'Abnormal milk, udder inflammation, sometimes systemic illness.',
      causes: 'Microbes enter via the teat canal, often strep/staph or coliforms.',
      treatment: 'Veterinary-directed therapy based on likely pathogens.',
      prevention: 'Hygienic milking and teat disinfection, clean bedding.'
    },
    {
      animal: 'Cow',
      name: 'Foot and Mouth Disease',
      image: null,
      symptoms: 'Fever, blisters in mouth/feet, drooling, lameness.',
      causes: 'Viral infection spread by contact or contaminated materials.',
      treatment: 'Supportive care, isolate herd, consult veterinarian immediately.',
      prevention: 'Vaccination, quarantine new animals, disinfect equipment.'
    },
    {
      animal: 'Dog',
      name: 'Canine Parvovirus',
      image: null,
      symptoms: 'Vomiting, severe diarrhea, lethargy, dehydration.',
      causes: 'Viral infection, often in unvaccinated puppies.',
      treatment: 'Urgent vet care, fluids, antiemetics, supportive therapy.',
      prevention: 'Vaccination and avoiding exposure to infected areas.'
    },
    {
      animal: 'Dog',
      name: 'Rabies',
      image: null,
      symptoms: 'Behavior changes, aggression, drooling, paralysis.',
      causes: 'Viral infection via bite of infected animal.',
      treatment: 'No cure once clinical signs appear; immediate vet contact.',
      prevention: 'Routine rabies vaccination, avoid wildlife exposure.'
    },
    {
      animal: 'Goat',
      name: 'Peste des petits ruminants (PPR)',
      image: null,
      symptoms: 'Fever, nasal discharge, oral lesions, diarrhea, pneumonia.',
      causes: 'Morbillivirus infection in small ruminants.',
      treatment: 'Supportive care and isolation under veterinary guidance.',
      prevention: 'Vaccination and strict biosecurity.'
    },
    {
      animal: 'Poultry',
      name: 'Newcastle Disease',
      image: null,
      symptoms: 'Respiratory signs, depression, nervous signs, or diarrhea.',
      causes: 'Avian paramyxovirus type 1 (highly contagious).',
      treatment: 'Supportive care; report outbreaks as required.',
      prevention: 'Vaccination and strict biosecurity.'
    },
    {
      animal: 'Poultry',
      name: 'Coccidiosis',
      image: null,
      symptoms: 'Diarrhea, poor growth, ruffled feathers, reduced production.',
      causes: 'Eimeria protozoa infecting intestinal tract.',
      treatment: 'Anticoccidial therapy and supportive care.',
      prevention: 'Vaccination or anticoccidials and clean litter.'
    },
    {
      animal: 'Cow',
      name: 'Bloat',
      image: null,
      symptoms: 'Swollen left abdomen, restlessness, reduced appetite.',
      causes: 'Gas buildup from rapid feed changes or lush forage.',
      treatment: 'Urgent veterinary care to relieve gas pressure.',
      prevention: 'Gradual diet changes and balanced roughage.'
    },
    {
      animal: 'Cow',
      name: 'Milk Fever',
      image: null,
      symptoms: 'Weakness, muscle tremors, cold ears, inability to stand.',
      causes: 'Low blood calcium around calving.',
      treatment: 'Calcium supplementation under veterinary care.',
      prevention: 'Balanced mineral intake before calving.'
    },
    {
      animal: 'Cow',
      name: 'Ketosis',
      image: null,
      symptoms: 'Decreased feed intake, reduced milk, lethargy.',
      causes: 'Energy deficit in early lactation (hyperketonemia).',
      treatment: 'Veterinary treatment to correct energy balance.',
      prevention: 'Proper transition diet and energy management.'
    },
    {
      animal: 'Cow',
      name: 'Lumpy Skin Disease',
      image: null,
      symptoms: 'Skin nodules, fever, enlarged lymph nodes.',
      causes: 'Viral infection spread by insects.',
      treatment: 'Supportive care and secondary infection control.',
      prevention: 'Vaccination and vector control.'
    },
    {
      animal: 'Dog',
      name: 'Canine Distemper',
      image: null,
      symptoms: 'Fever, respiratory and GI signs, sometimes neurologic signs.',
      causes: 'Canine distemper virus infection.',
      treatment: 'Supportive care with veterinary supervision.',
      prevention: 'Routine vaccination.'
    },
    {
      animal: 'Dog',
      name: 'Infectious Canine Hepatitis',
      image: null,
      symptoms: 'Fever, lethargy, abdominal pain, vomiting, eye changes.',
      causes: 'Canine adenovirus infection.',
      treatment: 'Supportive care and fluids under vet guidance.',
      prevention: 'Vaccination.'
    },
    {
      animal: 'Dog',
      name: 'Kennel Cough',
      image: null,
      symptoms: 'Dry hacking cough, gagging, nasal discharge.',
      causes: 'Bacterial/viral infection in crowded places.',
      treatment: 'Rest, cough suppressants, vet-guided antibiotics.',
      prevention: 'Vaccination and avoiding crowded kennels.'
    },
    {
      animal: 'Dog',
      name: 'Tick Fever',
      image: null,
      symptoms: 'Fever, lethargy, pale gums, loss of appetite.',
      causes: 'Tick-borne infection.',
      treatment: 'Veterinary antibiotics and tick control.',
      prevention: 'Regular tick prevention and grooming.'
    },
    {
      animal: 'Goat',
      name: 'Enterotoxemia',
      image: null,
      symptoms: 'Sudden death, diarrhea, abdominal pain.',
      causes: 'Overgrowth of clostridial bacteria after feed change.',
      treatment: 'Emergency antitoxin and supportive care.',
      prevention: 'Vaccination and gradual diet changes.'
    },
    {
      animal: 'Goat',
      name: 'Foot Rot',
      image: null,
      symptoms: 'Lameness, foul odor, hoof lesions.',
      causes: 'Bacterial infection in wet conditions.',
      treatment: 'Hoof trimming, antiseptic footbath, antibiotics.',
      prevention: 'Dry housing and routine hoof care.'
    },
    {
      animal: 'Goat',
      name: 'Orf',
      image: null,
      symptoms: 'Scabby lesions on lips and muzzle.',
      causes: 'Parapoxvirus infection.',
      treatment: 'Supportive care; isolate to prevent spread.',
      prevention: 'Vaccination and hygiene.'
    },
    {
      animal: 'Poultry',
      name: 'Avian Influenza',
      image: null,
      symptoms: 'Sudden death, respiratory distress, drop in eggs.',
      causes: 'Highly contagious influenza virus.',
      treatment: 'Report immediately; follow local veterinary guidance.',
      prevention: 'Biosecurity and controlled access.'
    },
    {
      animal: 'Poultry',
      name: 'Infectious Bursal Disease',
      image: null,
      symptoms: 'Depression, ruffled feathers, diarrhea.',
      causes: 'Viral infection affecting immune system.',
      treatment: 'Supportive care and strict sanitation.',
      prevention: 'Vaccination program.'
    }
  ],
  drugs: [
    {
      name: 'Oxytetracycline',
      use: 'Tetracycline-class antibiotic for susceptible bacterial infections.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle, Goat, Sheep',
      image: null
    },
    {
      name: 'Doxycycline',
      use: 'Tetracycline-class antibiotic for susceptible bacterial infections.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Dog, Cat',
      image: null
    },
    {
      name: 'Ivermectin',
      use: 'Antiparasitic used for nematodes and some external parasites.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle, Goat, Dog',
      image: null
    },
    {
      name: 'Meloxicam',
      use: 'Pain and inflammation control.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Dog, Cattle',
      image: null
    },
    {
      name: 'Amoxicillin-Clavulanate',
      use: 'Antibiotic for respiratory and skin infections.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Dog, Cat',
      image: null
    },
    {
      name: 'Enrofloxacin',
      use: 'Fluoroquinolone antibiotic for susceptible bacterial infections.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Poultry, Cattle',
      image: null
    },
    {
      name: 'Albendazole',
      use: 'Dewormer for roundworms and tapeworms.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle, Goat, Sheep',
      image: null
    },
    {
      name: 'Flunixin Meglumine',
      use: 'Anti-inflammatory and fever control.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle, Horse',
      image: null
    },
    {
      name: 'Ceftiofur',
      use: 'Antibiotic for respiratory infections and metritis.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle, Swine',
      image: null
    },
    {
      name: 'Dexamethasone',
      use: 'Steroid for inflammation and allergic reactions.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Dog, Cattle',
      image: null
    },
    {
      name: 'Toltrazuril',
      use: 'Anticoccidial for protozoal infections.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Poultry, Goat',
      image: null
    },
    {
      name: 'Vitamin B Complex',
      use: 'Nerve and appetite support.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle, Goat, Dog',
      image: null
    },
    {
      name: 'Calcium Borogluconate',
      use: 'Treatment for milk fever and hypocalcemia.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Cattle',
      image: null
    },
    {
      name: 'Gentamicin',
      use: 'Aminoglycoside antibiotic for susceptible bacterial infections.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Dog, Cattle',
      image: null
    },
    {
      name: 'Pyrantel Pamoate',
      use: 'Dewormer for roundworms and hookworms.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Dog, Cat',
      image: null
    },
    {
      name: 'Sulfaquinoxaline',
      use: 'Anticoccidial for poultry.',
      dosage: 'As prescribed by a veterinarian.',
      animal: 'Poultry',
      image: null
    }
  ],
  breeds: [
    {
      name: 'Holstein Friesian',
      origin: 'Netherlands',
      characteristics: 'Large dairy breed noted for high milk yield.',
      use: 'Milk',
      image: null
    },
    {
      name: 'Jersey',
      origin: 'United Kingdom',
      characteristics: 'Smaller dairy breed with rich, high-butterfat milk.',
      use: 'Milk',
      image: null
    },
    {
      name: 'Guernsey',
      origin: 'United Kingdom',
      characteristics: 'Dairy breed noted for rich, yellow-tinged milk.',
      use: 'Milk',
      image: null
    },
    {
      name: 'Gir',
      origin: 'India',
      characteristics: 'Heat tolerant, long ears, curved horns.',
      use: 'Milk',
      image: null
    },
    {
      name: 'Labrador Retriever',
      origin: 'Canada (Newfoundland)',
      characteristics: 'Friendly, outgoing, and active sporting dog.',
      use: 'Pet',
      image: null
    },
    {
      name: 'German Shepherd',
      origin: 'Germany',
      characteristics: 'Courageous, confident, and highly intelligent.',
      use: 'Pet',
      image: null
    },
    {
      name: 'Boer Goat',
      origin: 'South Africa',
      characteristics: 'Fast growth, muscular body.',
      use: 'Meat',
      image: null
    },
    {
      name: 'Rhode Island Red',
      origin: 'USA',
      characteristics: 'Dual-purpose, hardy bird with good egg production.',
      use: 'Eggs',
      image: null
    },
    {
      name: 'Sahiwal',
      origin: 'India',
      characteristics: 'Heat tolerant, good milk yield, calm temperament.',
      use: 'Milk',
      image: null
    },
    {
      name: 'Red Sindhi',
      origin: 'Pakistan',
      characteristics: 'Adapted to hot climates, good milk yield.',
      use: 'Milk',
      image: null
    },
    {
      name: 'Angus',
      origin: 'Scotland',
      characteristics: 'Beef breed known for carcass quality and marbling.',
      use: 'Meat',
      image: null
    },
    {
      name: 'Beagle',
      origin: 'United Kingdom',
      characteristics: 'Friendly, strong scent drive, compact size.',
      use: 'Pet',
      image: null
    },
    {
      name: 'Pug',
      origin: 'China',
      characteristics: 'Small, affectionate, short muzzle.',
      use: 'Pet',
      image: null
    },
    {
      name: 'Kadaknath',
      origin: 'India',
      characteristics: 'Black plumage, hardy, flavorful meat.',
      use: 'Meat',
      image: null
    },
    {
      name: 'White Leghorn',
      origin: 'Italy',
      characteristics: 'Light-bodied breed known for high egg production.',
      use: 'Eggs',
      image: null
    }
  ],
  notes: [
    {
      subject: 'Anatomy',
      chapter: 'Skeletal System',
      topic: 'Bones and joints overview',
      pdf: null
    },
    {
      subject: 'Anatomy',
      chapter: 'Digestive System',
      topic: 'Ruminant stomach compartments',
      pdf: null
    },
    {
      subject: 'Physiology',
      chapter: 'Cardiovascular',
      topic: 'Heart anatomy and circulation',
      pdf: null
    },
    {
      subject: 'Biochemistry',
      chapter: 'Enzymes',
      topic: 'Enzyme kinetics basics',
      pdf: null
    },
    {
      subject: 'Pharmacology',
      chapter: 'Antibiotics',
      topic: 'Classes and spectrum of action',
      pdf: null
    },
    {
      subject: 'Pathology',
      chapter: 'Inflammation',
      topic: 'Acute vs chronic inflammation',
      pdf: null
    },
    {
      subject: 'Pharmacology',
      chapter: 'Anti-inflammatory Drugs',
      topic: 'NSAIDs and corticosteroids overview',
      pdf: null
    },
    {
      subject: 'Pathology',
      chapter: 'Infectious Diseases',
      topic: 'Host-pathogen interaction basics',
      pdf: null
    },
    {
      subject: 'Microbiology',
      chapter: 'Bacteriology',
      topic: 'Gram positive vs gram negative',
      pdf: null
    },
    {
      subject: 'Microbiology',
      chapter: 'Virology',
      topic: 'Structure of animal viruses',
      pdf: null
    },
    {
      subject: 'Medicine',
      chapter: 'Ruminant Medicine',
      topic: 'Common digestive disorders',
      pdf: null
    },
    {
      subject: 'Medicine',
      chapter: 'Small Animal Medicine',
      topic: 'Fever workup and supportive care',
      pdf: null
    },
    {
      subject: 'Nutrition',
      chapter: 'Ruminant Nutrition',
      topic: 'Basics of roughage vs concentrate feeding',
      pdf: null
    },
    {
      subject: 'Parasitology',
      chapter: 'Protozoa',
      topic: 'Coccidia and disease impact',
      pdf: null
    },
    {
      subject: 'Immunology',
      chapter: 'Innate and Adaptive',
      topic: 'Core immune responses in animals',
      pdf: null
    },
    {
      subject: 'Microbiology',
      chapter: 'Bacteriology & Mycology',
      topic: 'Pathogen structure and classification',
      pdf: null
    },
    {
      subject: 'Virology',
      chapter: 'Animal Viruses',
      topic: 'Replication cycles and host response',
      pdf: null
    },
    {
      subject: 'Parasitology',
      chapter: 'Helminths',
      topic: 'Nematodes and cestodes overview',
      pdf: null
    }
  ],
  feeds: [
    {
      name: 'Silage',
      value: 'Forage preserved by anaerobic fermentation.',
      uses: 'Stable feed supply for ruminants.',
      animals: 'Cow, Goat',
      image: null
    },
    {
      name: 'Hay',
      value: 'Dried forage used as roughage.',
      uses: 'Baseline fiber source for ruminants.',
      animals: 'Cow, Goat, Sheep',
      image: null
    },
    {
      name: 'Roughage',
      value: 'High fiber, low nutrient density feed.',
      uses: 'Supports rumen function and gut health.',
      animals: 'Cow, Goat, Sheep',
      image: null
    },
    {
      name: 'Concentrate Feed',
      value: 'High nutrient density, low fiber feed.',
      uses: 'Boosts energy and protein intake.',
      animals: 'Cow, Goat, Poultry',
      image: null
    },
    {
      name: 'Mineral Mix',
      value: 'Essential minerals and trace elements.',
      uses: 'Prevents deficiencies and improves immunity.',
      animals: 'Cow, Goat, Poultry',
      image: null
    },
    {
      name: 'Green Fodder',
      value: 'Fresh fiber and vitamins.',
      uses: 'Daily forage with good hydration.',
      animals: 'Cow, Goat',
      image: null
    },
    {
      name: 'Maize Silage',
      value: 'High energy fermented fodder.',
      uses: 'Boosts milk yield during dry season.',
      animals: 'Cow, Goat',
      image: null
    },
    {
      name: 'Rice Bran',
      value: 'Energy and fat with moderate protein.',
      uses: 'Supplement for cattle and poultry.',
      animals: 'Cow, Poultry',
      image: null
    },
    {
      name: 'Soybean Meal',
      value: 'High protein feed ingredient.',
      uses: 'Protein supplement for growth and milk.',
      animals: 'Cow, Poultry',
      image: null
    },
    {
      name: 'Wheat Bran',
      value: 'Fiber and moderate protein.',
      uses: 'Digestive health and ration bulk.',
      animals: 'Cow, Goat',
      image: null
    },
    {
      name: 'Fish Meal',
      value: 'High-quality protein and minerals.',
      uses: 'Fast growth and egg production.',
      animals: 'Poultry',
      image: null
    },
    {
      name: 'Urea Molasses Block',
      value: 'Non-protein nitrogen and energy.',
      uses: 'Improves rumen function and intake.',
      animals: 'Cow, Goat',
      image: null
    }
  ]
};

async function seedTableIfEmpty(table, columns, rows) {
  const { rows: countRows } = await pool.query(`SELECT COUNT(*)::int AS count FROM ${table}`);
  if (countRows[0].count > 0) return;
  for (const row of rows) {
    const values = columns.map((col) => row[col] ?? null);
    const placeholders = values.map((_, index) => `$${index + 1}`).join(',');
    await pool.query(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${placeholders})`, values);
  }
}

async function ensureSeedData() {
  await seedTableIfEmpty(
    'diseases',
    ['animal', 'name', 'image', 'symptoms', 'causes', 'treatment', 'prevention'],
    seedData.diseases
  );
  await seedTableIfEmpty('drugs', ['name', 'use', 'dosage', 'animal', 'image'], seedData.drugs);
  await seedTableIfEmpty('breeds', ['name', 'origin', 'characteristics', 'use', 'image'], seedData.breeds);
  await seedTableIfEmpty('study_notes', ['subject', 'chapter', 'topic', 'pdf'], seedData.notes);
  await seedTableIfEmpty('feeds', ['name', 'value', 'uses', 'animals', 'image'], seedData.feeds);
}

function signToken(admin) {
  return jwt.sign({ adminId: admin.id, email: admin.email }, JWT_SECRET, { expiresIn: '8h' });
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.admin = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function parseQuery(searchParams) {
  const value = (searchParams || '').trim().toLowerCase();
  return value;
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/', (req, res) => {
  res.send('IS Vet Hub backend is running.');
});

app.get('/api', (req, res) => {
  res.json({ status: 'ok', message: 'IS Vet Hub API' });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  return res.status(403).json({ error: 'Password login disabled. Use Google login.' });
});

app.get('/api/auth/google', (req, res) => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.status(500).send('Google OAuth not configured');
  }
  const url = googleClient.generateAuthUrl({
    access_type: 'offline',
    scope: ['openid', 'email', 'profile'],
    prompt: 'consent'
  });
  return res.redirect(url);
});

app.get('/api/auth/google/callback', async (req, res) => {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.status(500).send('Google OAuth not configured');
  }
  const code = req.query.code;
  if (!code) return res.status(400).send('Missing code');
  try {
    const { tokens } = await googleClient.getToken(code);
    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();
    const email = payload?.email;
    if (!email) return res.status(400).send('Email not available');
    if (email !== ADMIN_EMAIL) {
      return res.status(403).send('Not authorized');
    }

    const existing = await pool.query('SELECT * FROM admins WHERE email = $1', [email]);
    let admin = existing.rows[0];
    if (!admin) {
      const hash = await bcrypt.hash(ADMIN_DEFAULT_PASSWORD, 10);
      const created = await pool.query(
        'INSERT INTO admins (email, password_hash) VALUES ($1, $2) RETURNING *',
        [email, hash]
      );
      admin = created.rows[0];
    }

    const token = signToken(admin);
    return res.redirect(`${APP_ORIGIN}/?token=${token}`);
  } catch (error) {
    console.error('Google OAuth error:', error.message);
    return res.status(500).send('Google login failed');
  }
});

app.post('/api/auth/request-reset', authLimiter, (req, res) => {
  return res.status(403).json({ error: 'Password reset disabled. Use Google login.' });
});

app.post('/api/auth/reset-password', authLimiter, (req, res) => {
  return res.status(403).json({ error: 'Password reset disabled. Use Google login.' });
});

app.get('/api/diseases', async (req, res) => {
  const animal = req.query.animal || 'all';
  const search = parseQuery(req.query.search || '');
  const params = [];
  const where = [];

  if (animal !== 'all') {
    params.push(animal);
    where.push(`animal = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    where.push(`LOWER(name) LIKE $${params.length}`);
  }

  const query = `SELECT * FROM diseases ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name ASC`;
  const { rows } = await pool.query(query, params);
  res.json(rows);
});

app.post('/api/diseases', authRequired, async (req, res) => {
  const schema = z.object({
    animal: z.string().min(2),
    name: z.string().min(2),
    image: z.string().optional().nullable(),
    symptoms: z.string().min(2),
    causes: z.string().min(2),
    treatment: z.string().min(2),
    prevention: z.string().min(2)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });

  const { animal, name, image, symptoms, causes, treatment, prevention } = parsed.data;
  const { rows } = await pool.query(
    'INSERT INTO diseases (animal, name, image, symptoms, causes, treatment, prevention) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [animal, name, image || null, symptoms, causes, treatment, prevention]
  );
  res.json(rows[0]);
});

app.put('/api/diseases/:id', authRequired, async (req, res) => {
  const schema = z.object({
    animal: z.string().min(2),
    name: z.string().min(2),
    image: z.string().optional().nullable(),
    symptoms: z.string().min(2),
    causes: z.string().min(2),
    treatment: z.string().min(2),
    prevention: z.string().min(2)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });

  const { animal, name, image, symptoms, causes, treatment, prevention } = parsed.data;
  const { rows } = await pool.query(
    'UPDATE diseases SET animal=$1, name=$2, image=$3, symptoms=$4, causes=$5, treatment=$6, prevention=$7 WHERE id=$8 RETURNING *',
    [animal, name, image || null, symptoms, causes, treatment, prevention, req.params.id]
  );
  res.json(rows[0]);
});

app.delete('/api/diseases/:id', authRequired, async (req, res) => {
  await pool.query('DELETE FROM diseases WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/drugs', async (req, res) => {
  const search = parseQuery(req.query.search || '');
  const params = [];
  const where = [];
  if (search) {
    params.push(`%${search}%`);
    where.push(`LOWER(name) LIKE $${params.length}`);
  }
  const query = `SELECT * FROM drugs ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name ASC`;
  const { rows } = await pool.query(query, params);
  res.json(rows);
});

app.post('/api/drugs', authRequired, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    use: z.string().min(2),
    dosage: z.string().min(2),
    animal: z.string().min(2),
    image: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, use, dosage, animal, image } = parsed.data;
  const { rows } = await pool.query(
    'INSERT INTO drugs (name, use, dosage, animal, image) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [name, use, dosage, animal, image || null]
  );
  res.json(rows[0]);
});

app.put('/api/drugs/:id', authRequired, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    use: z.string().min(2),
    dosage: z.string().min(2),
    animal: z.string().min(2),
    image: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, use, dosage, animal, image } = parsed.data;
  const { rows } = await pool.query(
    'UPDATE drugs SET name=$1, use=$2, dosage=$3, animal=$4, image=$5 WHERE id=$6 RETURNING *',
    [name, use, dosage, animal, image || null, req.params.id]
  );
  res.json(rows[0]);
});

app.delete('/api/drugs/:id', authRequired, async (req, res) => {
  await pool.query('DELETE FROM drugs WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/breeds', async (req, res) => {
  const search = parseQuery(req.query.search || '');
  const params = [];
  const where = [];
  if (search) {
    params.push(`%${search}%`);
    where.push(`LOWER(name) LIKE $${params.length}`);
  }
  const query = `SELECT * FROM breeds ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name ASC`;
  const { rows } = await pool.query(query, params);
  res.json(rows);
});

app.post('/api/breeds', authRequired, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    origin: z.string().min(2),
    characteristics: z.string().min(2),
    use: z.string().min(2),
    image: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, origin, characteristics, use, image } = parsed.data;
  const { rows } = await pool.query(
    'INSERT INTO breeds (name, origin, characteristics, use, image) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [name, origin, characteristics, use, image || null]
  );
  res.json(rows[0]);
});

app.put('/api/breeds/:id', authRequired, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    origin: z.string().min(2),
    characteristics: z.string().min(2),
    use: z.string().min(2),
    image: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, origin, characteristics, use, image } = parsed.data;
  const { rows } = await pool.query(
    'UPDATE breeds SET name=$1, origin=$2, characteristics=$3, use=$4, image=$5 WHERE id=$6 RETURNING *',
    [name, origin, characteristics, use, image || null, req.params.id]
  );
  res.json(rows[0]);
});

app.delete('/api/breeds/:id', authRequired, async (req, res) => {
  await pool.query('DELETE FROM breeds WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/notes', async (req, res) => {
  const search = parseQuery(req.query.search || '');
  const params = [];
  const where = [];
  if (search) {
    params.push(`%${search}%`);
    where.push(`LOWER(subject) LIKE $${params.length} OR LOWER(topic) LIKE $${params.length} OR LOWER(chapter) LIKE $${params.length}`);
  }
  const query = `SELECT * FROM study_notes ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY subject ASC`;
  const { rows } = await pool.query(query, params);
  res.json(rows);
});

app.post('/api/notes', authRequired, async (req, res) => {
  const schema = z.object({
    subject: z.string().min(2),
    chapter: z.string().min(2),
    topic: z.string().min(2),
    pdf: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { subject, chapter, topic, pdf } = parsed.data;
  const { rows } = await pool.query(
    'INSERT INTO study_notes (subject, chapter, topic, pdf) VALUES ($1,$2,$3,$4) RETURNING *',
    [subject, chapter, topic, pdf || null]
  );
  res.json(rows[0]);
});

app.put('/api/notes/:id', authRequired, async (req, res) => {
  const schema = z.object({
    subject: z.string().min(2),
    chapter: z.string().min(2),
    topic: z.string().min(2),
    pdf: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { subject, chapter, topic, pdf } = parsed.data;
  const { rows } = await pool.query(
    'UPDATE study_notes SET subject=$1, chapter=$2, topic=$3, pdf=$4 WHERE id=$5 RETURNING *',
    [subject, chapter, topic, pdf || null, req.params.id]
  );
  res.json(rows[0]);
});

app.delete('/api/notes/:id', authRequired, async (req, res) => {
  await pool.query('DELETE FROM study_notes WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/feeds', async (req, res) => {
  const search = parseQuery(req.query.search || '');
  const params = [];
  const where = [];
  if (search) {
    params.push(`%${search}%`);
    where.push(`LOWER(name) LIKE $${params.length}`);
  }
  const query = `SELECT * FROM feeds ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name ASC`;
  const { rows } = await pool.query(query, params);
  res.json(rows);
});

app.post('/api/feeds', authRequired, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    value: z.string().min(2),
    uses: z.string().min(2),
    animals: z.string().min(2),
    image: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, value, uses, animals, image } = parsed.data;
  const { rows } = await pool.query(
    'INSERT INTO feeds (name, value, uses, animals, image) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [name, value, uses, animals, image || null]
  );
  res.json(rows[0]);
});

app.put('/api/feeds/:id', authRequired, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    value: z.string().min(2),
    uses: z.string().min(2),
    animals: z.string().min(2),
    image: z.string().optional().nullable()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, value, uses, animals, image } = parsed.data;
  const { rows } = await pool.query(
    'UPDATE feeds SET name=$1, value=$2, uses=$3, animals=$4, image=$5 WHERE id=$6 RETURNING *',
    [name, value, uses, animals, image || null, req.params.id]
  );
  res.json(rows[0]);
});

app.delete('/api/feeds/:id', authRequired, async (req, res) => {
  await pool.query('DELETE FROM feeds WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

app.listen(PORT, async () => {
  await ensureSchema();
  await ensureAdminSeed();
  await ensureSeedData();
  console.log(`Server running on port ${PORT}`);
});
