import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

let client
let db
let seeded = false

async function connectToMongo() {
  if (!client) {
    client = new MongoClient(process.env.MONGO_URL)
    await client.connect()
  }
  if (!db) {
    db = client.db(process.env.DB_NAME || 'wardrobe_talks')
  }
  return db
}

function handleCORS(response) {
  response.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.headers.set('Access-Control-Allow-Credentials', 'true')
  return response
}

export async function OPTIONS() {
  return handleCORS(new NextResponse(null, { status: 200 }))
}

const ADMIN_EMAIL = 'admin@wardrobetalks.com'
const ADMIN_PASSWORD = 'wardrobe@2025'
const ADMIN_TOKEN = 'wt_admin_secure_token_2025'

function isAuthed(request) {
  const auth = request.headers.get('authorization') || ''
  return auth === `Bearer ${ADMIN_TOKEN}`
}

// Flat-file Database Fallback Helpers
function readBackupData(collectionName) {
  try {
    const backupPath = path.join(process.cwd(), 'db_backup.json')
    if (fs.existsSync(backupPath)) {
      const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
      return backupData[collectionName] || []
    }
  } catch (err) {
    console.error(`Failed to read backup for ${collectionName}:`, err)
  }
  return []
}

function writeBackupData(collectionName, data) {
  try {
    const backupPath = path.join(process.cwd(), 'db_backup.json')
    let backupContent = {}
    if (fs.existsSync(backupPath)) {
      backupContent = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
    }
    backupContent[collectionName] = data
    fs.writeFileSync(backupPath, JSON.stringify(backupContent, null, 2), 'utf8')
  } catch (err) {
    console.error(`Failed to write backup for ${collectionName}:`, err)
  }
}

// Seed initial products if collection empty
async function seedProducts(db) {
  if (seeded) return
  seeded = true

  // Try seeding from db_backup.json
  let backupData = null
  try {
    const backupPath = path.join(process.cwd(), 'db_backup.json')
    if (fs.existsSync(backupPath)) {
      backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
    }
  } catch (err) {
    console.error('Failed to read db_backup.json:', err)
  }

  if (backupData) {
    // Seed settings
    const settingsCount = await db.collection('settings').countDocuments()
    if (settingsCount === 0 && backupData.settings && backupData.settings.length > 0) {
      const settingsToInsert = backupData.settings.map(({ _id, ...s }) => s)
      await db.collection('settings').insertMany(settingsToInsert)
    }

    // Seed products
    const productsCount = await db.collection('products').countDocuments()
    if (productsCount === 0 && backupData.products && backupData.products.length > 0) {
      const productsToInsert = backupData.products.map(({ _id, ...p }) => ({
        ...p,
        createdAt: p.createdAt ? new Date(p.createdAt) : new Date()
      }))
      await db.collection('products').insertMany(productsToInsert)
    }

    // Seed blogs
    const blogsCount = await db.collection('blogs').countDocuments()
    if (blogsCount === 0 && backupData.blogs && backupData.blogs.length > 0) {
      const blogsToInsert = backupData.blogs.map(({ _id, ...b }) => ({
        ...b,
        createdAt: b.createdAt ? new Date(b.createdAt) : new Date()
      }))
      await db.collection('blogs').insertMany(blogsToInsert)
    }

    // Seed gallery
    const galleryCount = await db.collection('gallery').countDocuments()
    if (galleryCount === 0 && backupData.gallery && backupData.gallery.length > 0) {
      const galleryToInsert = backupData.gallery.map(({ _id, ...g }) => ({
        ...g,
        createdAt: g.createdAt ? new Date(g.createdAt) : new Date()
      }))
      await db.collection('gallery').insertMany(galleryToInsert)
    }

    // Seed heroSlides
    const heroSlidesCount = await db.collection('heroSlides').countDocuments()
    if (heroSlidesCount === 0 && backupData.heroSlides && backupData.heroSlides.length > 0) {
      const heroSlidesToInsert = backupData.heroSlides.map(({ _id, ...h }) => ({
        ...h,
        createdAt: h.createdAt ? new Date(h.createdAt) : new Date()
      }))
      await db.collection('heroSlides').insertMany(heroSlidesToInsert)
    }
    return
  }

  // Fallback defaults
  const defaultSettings = {
    whatsappNumber: '+919885525611',
    whatsappCommunity: 'https://chat.whatsapp.com/KwfqIRFfq9TIR3O657M0EZ',
    instagramUrl: 'https://www.instagram.com/wardrobe.talks?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw==',
    facebookUrl: '',
    youtubeUrl: '',
    inquiryEmail: '',
    storeAddress: '12, Linking Road, Bandra West, Mumbai 400050',
    storeMapsUrl: 'https://www.google.com/maps/search/?api=1&query=12+Linking+Road+Bandra+West+Mumbai+400050',
    brandTagline: 'Where threads tell stories.',
    heroHeadline: 'Couture, Quietly Spoken.',
    heroSubtext: 'A Hydrabad atelier crafting heirloom Indian wear since 2020.',
  }
  const exists = await db.collection('settings').findOne({ id: 'main' })
  if (!exists) {
    await db.collection('settings').insertOne({ id: 'main', ...defaultSettings })
  }

  // Always ensure gallery exists
  const galleryCount = await db.collection('gallery').countDocuments()
  if (galleryCount === 0) {
    const galleryImgs = [
      'https://images.unsplash.com/photo-1571908599407-cdb918ed83bf?w=600',
      'https://images.unsplash.com/photo-1597983073750-16f5ded1321f?w=600',
      'https://images.pexels.com/photos/37628608/pexels-photo-37628608.jpeg?w=600',
      'https://images.unsplash.com/photo-1707576618343-26a1b377ca7a?w=600',
      'https://images.pexels.com/photos/28405815/pexels-photo-28405815.jpeg?w=600',
      'https://images.unsplash.com/photo-1654764746225-e63f5e90facd?w=600',
    ]
    await db.collection('gallery').insertMany(
      galleryImgs.map((src, i) => ({ id: uuidv4(), image: src, link: '', order: i, createdAt: new Date() }))
    )
  }

  // Always ensure hero slides exist
  const heroCount = await db.collection('heroSlides').countDocuments()
  if (heroCount === 0) {
    const heroes = [
      {
        image: 'https://images.unsplash.com/photo-1610047614301-13c63f00c032?w=1920&q=85',
        kicker: 'The Bridal Edit',
        title: 'Heirloom Bridal Couture',
        subtitle: 'Hand-embroidered lehengas crafted over months in our Mumbai atelier.',
        ctaLabel: 'Explore Bridal',
        ctaTarget: 'women',
      },
      {
        image: 'https://images.unsplash.com/photo-1629118477133-b8b1499f2b8a?w=1920&q=85',
        kicker: 'New Arrivals',
        title: 'Couture, Quietly Spoken.',
        subtitle: 'Just off the karigars’ tables — the season’s newest pieces.',
        ctaLabel: 'View Latest',
        ctaTarget: 'women',
      },
      {
        image: 'https://images.unsplash.com/photo-1503160865267-af4660ce7bf2?w=1920&q=85',
        kicker: 'As Seen On',
        title: 'The Celebrity Edit',
        subtitle: 'Worn on the red carpet, on the silver screen, into the spotlight.',
        ctaLabel: 'See the Archive',
        ctaTarget: 'celebrity',
      },
      {
        image: 'https://images.pexels.com/photos/9850415/pexels-photo-9850415.jpeg?w=1920',
        kicker: 'Inside the Atelier',
        title: 'Where Threads Tell Stories',
        subtitle: 'A decade of slow couture, hand-shaped by twenty-three master karigars.',
        ctaLabel: 'The Atelier Story',
        ctaTarget: 'about',
      },
    ]
    await db.collection('heroSlides').insertMany(
      heroes.map((h, i) => ({ id: uuidv4(), order: i, createdAt: new Date(), ...h }))
    )
  }

  const count = await db.collection('products').countDocuments()
  if (count > 0) return

  const now = new Date()
  const seed = [
    { title: 'Rukmini Bridal Lehenga', description: 'A regal red and gold zardozi lehenga hand-embroidered over 600 hours. Crafted on raw Banarasi silk with vintage motifs.', category: 'Women', subcategory: 'Bridal Lehenga', images: ['https://images.unsplash.com/photo-1610047614301-13c63f00c032', 'https://images.unsplash.com/photo-1610047614256-023d7c028d0b'], designerNotes: 'Inspired by Rajput royalty. Pair with temple jewellery for the muhurat ceremony.', fabric: 'Raw Banarasi Silk, Zardozi work', occasion: 'Wedding, Reception', featured: true },
    { title: 'Mehr Crimson Couture', description: 'A statement bridal piece with mirror and dabka work, paired with a velvet blouse and tulle dupatta.', category: 'Women', subcategory: 'Bridal Lehenga', images: ['https://images.unsplash.com/photo-1610047614256-023d7c028d0b', 'https://images.unsplash.com/photo-1610047614301-13c63f00c032'], designerNotes: 'A modern bride\'s heirloom — versatile enough to be re-worn.', fabric: 'Velvet, Tulle, Mirror work', occasion: 'Wedding', featured: true },
    { title: 'Ivory Reverie', description: 'A pastel ivory lehenga with delicate French knot embroidery, suitable for the modern intimate wedding.', category: 'Women', subcategory: 'Bridal Edit', images: ['https://images.pexels.com/photos/12791932/pexels-photo-12791932.jpeg'], designerNotes: 'Light yet ornate — the perfect daytime bride.', fabric: 'Organza, French knot', occasion: 'Wedding, Engagement', featured: true },
    { title: 'Heritage Bridal Blouse', description: 'Hand-embroidered raw silk blouse with sleeve gota work and sweetheart neckline.', category: 'Women', subcategory: 'Bridal Blouse', images: ['https://images.pexels.com/photos/12791932/pexels-photo-12791932.jpeg'], designerNotes: 'Pairs with any of our lehengas. Bespoke tailoring available.', fabric: 'Raw Silk, Gota Patti', occasion: 'Wedding', featured: false },
    { title: 'Jahanara Anarkali', description: 'A floor-grazing Anarkali in champagne georgette with chikankari and pearl work.', category: 'Women', subcategory: 'Anarkali', images: ['https://images.unsplash.com/photo-1571908599407-cdb918ed83bf', 'https://images.unsplash.com/photo-1597983073750-16f5ded1321f'], designerNotes: 'Designed for sangeet & cocktail evenings.', fabric: 'Georgette, Chikankari', occasion: 'Sangeet, Cocktail', featured: true },
    { title: 'Noor Anarkali Set', description: 'Emerald velvet Anarkali with antique zari motifs and matching organza dupatta.', category: 'Women', subcategory: 'Anarkali', images: ['https://images.unsplash.com/photo-1597983073750-16f5ded1321f'], designerNotes: 'Best worn with statement polki earrings.', fabric: 'Velvet, Zari', occasion: 'Reception', featured: false },
    { title: 'Saanjh Anarkali', description: 'A sunset-hued Anarkali — ombre dyed and finished with sequin scatter.', category: 'Women', subcategory: 'Anarkali', images: ['https://images.unsplash.com/photo-1756483509254-3cc48a5a15b2'], designerNotes: 'Evening wear, modern silhouette.', fabric: 'Chiffon, Sequin', occasion: 'Cocktail, Mehendi', featured: false },
    { title: 'Sehra Casual Lehenga', description: 'Block printed cotton silk lehenga for the joyous Haldi morning.', category: 'Women', subcategory: 'Casual Lehenga', images: ['https://images.unsplash.com/photo-1617039487629-6babdcb2a24b'], designerNotes: 'Lightweight, breathable, vibrant.', fabric: 'Cotton Silk, Block Print', occasion: 'Haldi, Day Function', featured: true },
    { title: 'Mira Co-ord Set', description: 'A printed crop top with high-waist palazzo, finished with mirror detailing.', category: 'Women', subcategory: 'Co-ords', images: ['https://images.pexels.com/photos/37628608/pexels-photo-37628608.jpeg'], designerNotes: 'Travel-friendly couture.', fabric: 'Modal Silk', occasion: 'Brunch, Mehendi', featured: false },
    { title: 'Aarohi Co-ord', description: 'Pastel mint co-ord set with thread embroidery and tassel detail.', category: 'Women', subcategory: 'Co-ords', images: ['https://images.unsplash.com/photo-1707576618343-26a1b377ca7a'], designerNotes: 'Easy luxury for the modern muse.', fabric: 'Crepe', occasion: 'Day Event', featured: false },
    { title: 'Roohi Silk Palazzo Set', description: 'Tussar silk kurta with wide palazzo and zari border dupatta.', category: 'Women', subcategory: 'Silk Palazzo', images: ['https://images.pexels.com/photos/20407212/pexels-photo-20407212.jpeg'], designerNotes: 'Heritage silhouette refreshed.', fabric: 'Tussar Silk', occasion: 'Pooja, Festive', featured: false },
    { title: 'Zoya Sharara & Kurta', description: 'Pista green sharara with sequinned kurta and net dupatta.', category: 'Women', subcategory: 'Sharara & Kurta', images: ['https://images.pexels.com/photos/20158862/pexels-photo-20158862.jpeg'], designerNotes: 'Best for sangeet evenings.', fabric: 'Georgette, Sequin', occasion: 'Sangeet', featured: true },
    { title: 'Saanvi Ethnic Set', description: 'A versatile ethnic three-piece with intricate aari work.', category: 'Women', subcategory: 'Ethnic Wear', images: ['https://images.unsplash.com/photo-1654764746225-e63f5e90facd'], designerNotes: 'For the woman who wears tradition with confidence.', fabric: 'Silk Blend, Aari', occasion: 'Festive', featured: false },
    { title: 'Raja Bandhgala', description: 'Ink-black raw silk bandhgala with antique brass buttons.', category: 'Men', subcategory: 'Bandhgala', images: ['https://images.pexels.com/photos/28802603/pexels-photo-28802603.jpeg'], designerNotes: 'Sharply tailored — the wedding-season essential.', fabric: 'Raw Silk', occasion: 'Reception, Wedding', featured: true },
    { title: 'Veer Sherwani', description: 'Ivory sherwani with tone-on-tone resham work and matching stole.', category: 'Men', subcategory: 'Sherwani', images: ['https://images.pexels.com/photos/3998093/pexels-photo-3998093.jpeg'], designerNotes: 'For the groom who values understated luxury.', fabric: 'Silk, Resham', occasion: 'Wedding', featured: true },
    { title: 'Red Carpet Saree Drape', description: 'A pre-stitched chiffon saree drape worn at Cannes Film Festival, finished with crystal scatter.', category: 'Celebrity', subcategory: 'Red Carpet', images: ['https://images.unsplash.com/photo-1503160865267-af4660ce7bf2'], designerNotes: 'Crafted exclusively for a marquee Bollywood appearance.', fabric: 'Chiffon, Crystal', occasion: 'Red Carpet', featured: true },
    { title: 'Award Night Gown-Lehenga', description: 'Indo-western gown-lehenga fusion, debuted at a recent awards ceremony.', category: 'Celebrity', subcategory: 'Red Carpet', images: ['https://images.unsplash.com/photo-1668371679302-a8ec781e876e'], designerNotes: 'A bold take on Indian couture for the global stage.', fabric: 'Tulle, Hand-painted', occasion: 'Awards, Red Carpet', featured: true },
  ]

  const docs = seed.map(p => ({ id: uuidv4(), ...p, createdAt: now }))
  await db.collection('products').insertMany(docs)

  // Seed blogs
  const blogs = [
    { id: uuidv4(), title: 'The Art of Zardozi: A Vanishing Craft', excerpt: 'Tracing the centuries-old gold thread embroidery still practised in our Mumbai atelier.', content: 'Zardozi, which literally translates to "gold embroidery", traces its origin to ancient Persia and arrived in India during the Mughal era...\n\nAt Wardrobe Talks, every bridal piece carries a piece of this history. Our master karigars spend months on a single panel — each stitch deliberate, each motif loaded with story.', cover: 'https://images.pexels.com/photos/9850415/pexels-photo-9850415.jpeg', status: 'published', createdAt: now },
    { id: uuidv4(), title: 'How to Choose Your Bridal Lehenga', excerpt: 'A designer\'s honest guide — silhouette, fabric, and the emotion behind every choice.', content: 'Your bridal lehenga is not just couture — it is a memory you wear...\n\nStart by understanding what makes you feel like yourself. Trends will fade; the photograph will not.', cover: 'https://images.unsplash.com/photo-1610047614301-13c63f00c032', status: 'published', createdAt: now },
    { id: uuidv4(), title: 'Behind the Atelier: Our Master Karigars', excerpt: 'A glimpse into the hands that shape every Wardrobe Talks creation.', content: 'In our Mumbai workshop, twenty-three karigars hand-craft every piece...\n\nThis is slow fashion in its truest form.', cover: 'https://images.pexels.com/photos/7763068/pexels-photo-7763068.jpeg', status: 'published', createdAt: now },
  ]
  await db.collection('blogs').insertMany(blogs)
}

async function handleRoute(request, { params }) {
  const { path = [] } = params
  const route = `/${path.join('/')}`
  const method = request.method

  let db = null
  try {
    db = await connectToMongo()
    await seedProducts(db)
  } catch (err) {
    console.warn('MongoDB connection failed, falling back to local JSON data:', err.message)
  }

  try {
    // Health
    if ((route === '/' || route === '/root') && method === 'GET') {
      return handleCORS(NextResponse.json({ message: 'Wardrobe Talks API live', localMode: !db }))
    }

    // PRODUCTS
    if (route === '/products' && method === 'GET') {
      const url = new URL(request.url)
      const category = url.searchParams.get('category')
      const subcategory = url.searchParams.get('subcategory')
      const featured = url.searchParams.get('featured')
      
      let products = []
      if (db) {
        const q = {}
        if (category) q.category = category
        if (subcategory) q.subcategory = subcategory
        if (featured === 'true') q.featured = true
        products = await db.collection('products').find(q).sort({ createdAt: -1 }).toArray()
      } else {
        const localData = readBackupData('products')
        products = localData.filter(p => {
          if (category && p.category !== category) return false
          if (subcategory && p.subcategory !== subcategory) return false
          if (featured === 'true' && !p.featured) return false
          return true
        })
      }
      return handleCORS(NextResponse.json(products.map(({_id, ...r}) => r)))
    }

    if (route.startsWith('/products/') && method === 'GET') {
      const id = route.split('/')[2]
      let product = null
      let related = []
      if (db) {
        product = await db.collection('products').findOne({ id })
        if (product) {
          related = await db.collection('products')
            .find({ subcategory: product.subcategory, id: { $ne: id } })
            .limit(4).toArray()
        }
      } else {
        const localData = readBackupData('products')
        product = localData.find(p => p.id === id)
        if (product) {
          related = localData.filter(p => p.subcategory === product.subcategory && p.id !== id).slice(0, 4)
        }
      }
      if (!product) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
      const { _id, ...rest } = product
      return handleCORS(NextResponse.json({ ...rest, related: related.map(({_id, ...r}) => r) }))
    }

    if (route === '/products' && method === 'POST') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json()
      const doc = { id: uuidv4(), createdAt: new Date().toISOString(), featured: false, ...body }
      if (db) {
        await db.collection('products').insertOne(doc)
      } else {
        const localData = readBackupData('products')
        localData.push(doc)
        writeBackupData('products', localData)
      }
      const { _id, ...rest } = doc
      return handleCORS(NextResponse.json(rest))
    }

    if (route.startsWith('/products/') && method === 'PUT') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      const body = await request.json()
      delete body._id; delete body.id
      if (db) {
        await db.collection('products').updateOne({ id }, { $set: body })
      } else {
        const localData = readBackupData('products')
        const idx = localData.findIndex(p => p.id === id)
        if (idx !== -1) {
          localData[idx] = { ...localData[idx], ...body }
          writeBackupData('products', localData)
        }
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    if (route.startsWith('/products/') && method === 'DELETE') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      if (db) {
        await db.collection('products').deleteOne({ id })
      } else {
        const localData = readBackupData('products')
        const filtered = localData.filter(p => p.id !== id)
        writeBackupData('products', filtered)
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // INQUIRIES
    if (route === '/inquiries' && method === 'POST') {
      const body = await request.json()
      if (!body.name || !body.email || !body.message) {
        return handleCORS(NextResponse.json({ error: 'Missing fields' }, { status: 400 }))
      }
      const doc = { id: uuidv4(), createdAt: new Date().toISOString(), status: 'new', ...body }
      if (db) {
        await db.collection('inquiries').insertOne(doc)
      } else {
        const localData = readBackupData('inquiries')
        localData.push(doc)
        writeBackupData('inquiries', localData)
      }
      const { _id, ...rest } = doc
      return handleCORS(NextResponse.json(rest))
    }

    if (route === '/inquiries' && method === 'GET') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      let inquiries = []
      if (db) {
        inquiries = await db.collection('inquiries').find({}).sort({ createdAt: -1 }).toArray()
      } else {
        inquiries = readBackupData('inquiries').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      }
      return handleCORS(NextResponse.json(inquiries.map(({_id, ...r}) => r)))
    }

    if (route.startsWith('/inquiries/') && method === 'DELETE') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      if (db) {
        await db.collection('inquiries').deleteOne({ id })
      } else {
        const localData = readBackupData('inquiries')
        const filtered = localData.filter(i => i.id !== id)
        writeBackupData('inquiries', filtered)
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // BLOGS
    if (route === '/blogs' && method === 'GET') {
      const url = new URL(request.url)
      const all = url.searchParams.get('all') === 'true'
      let blogs = []
      if (db) {
        const q = all ? {} : { status: 'published' }
        blogs = await db.collection('blogs').find(q).sort({ createdAt: -1 }).toArray()
      } else {
        const localData = readBackupData('blogs')
        blogs = all ? localData : localData.filter(b => b.status === 'published')
      }
      return handleCORS(NextResponse.json(blogs.map(({_id, ...r}) => r)))
    }

    if (route.startsWith('/blogs/') && method === 'GET') {
      const id = route.split('/')[2]
      let blog = null
      if (db) {
        blog = await db.collection('blogs').findOne({ id })
      } else {
        const localData = readBackupData('blogs')
        blog = localData.find(b => b.id === id)
      }
      if (!blog) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
      const { _id, ...rest } = blog
      return handleCORS(NextResponse.json(rest))
    }

    if (route === '/blogs' && method === 'POST') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json()
      const doc = { id: uuidv4(), createdAt: new Date().toISOString(), status: 'draft', ...body }
      if (db) {
        await db.collection('blogs').insertOne(doc)
      } else {
        const localData = readBackupData('blogs')
        localData.push(doc)
        writeBackupData('blogs', localData)
      }
      const { _id, ...rest } = doc
      return handleCORS(NextResponse.json(rest))
    }

    if (route.startsWith('/blogs/') && method === 'PUT') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      const body = await request.json()
      delete body._id; delete body.id
      if (db) {
        await db.collection('blogs').updateOne({ id }, { $set: body })
      } else {
        const localData = readBackupData('blogs')
        const idx = localData.findIndex(b => b.id === id)
        if (idx !== -1) {
          localData[idx] = { ...localData[idx], ...body }
          writeBackupData('blogs', localData)
        }
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    if (route.startsWith('/blogs/') && method === 'DELETE') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      if (db) {
        await db.collection('blogs').deleteOne({ id })
      } else {
        const localData = readBackupData('blogs')
        const filtered = localData.filter(b => b.id !== id)
        writeBackupData('blogs', filtered)
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // HERO SLIDES
    if (route === '/hero' && method === 'GET') {
      let items = []
      if (db) {
        items = await db.collection('heroSlides').find({}).sort({ order: 1, createdAt: 1 }).toArray()
      } else {
        items = readBackupData('heroSlides').sort((a, b) => (a.order || 0) - (b.order || 0))
      }
      return handleCORS(NextResponse.json(items.map(({_id, ...r}) => r)))
    }
    if (route === '/hero' && method === 'POST') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json()
      const doc = { id: uuidv4(), createdAt: new Date().toISOString(), order: 999, ctaTarget: 'women', ...body }
      if (db) {
        await db.collection('heroSlides').insertOne(doc)
      } else {
        const localData = readBackupData('heroSlides')
        localData.push(doc)
        writeBackupData('heroSlides', localData)
      }
      const { _id, ...rest } = doc
      return handleCORS(NextResponse.json(rest))
    }
    if (route.startsWith('/hero/') && method === 'PUT') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      const body = await request.json()
      delete body._id; delete body.id
      if (db) {
        await db.collection('heroSlides').updateOne({ id }, { $set: body })
      } else {
        const localData = readBackupData('heroSlides')
        const idx = localData.findIndex(h => h.id === id)
        if (idx !== -1) {
          localData[idx] = { ...localData[idx], ...body }
          writeBackupData('heroSlides', localData)
        }
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }
    if (route.startsWith('/hero/') && method === 'DELETE') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      if (db) {
        await db.collection('heroSlides').deleteOne({ id })
      } else {
        const localData = readBackupData('heroSlides')
        const filtered = localData.filter(h => h.id !== id)
        writeBackupData('heroSlides', filtered)
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // GALLERY (Daily Atelier)
    if (route === '/gallery' && method === 'GET') {
      let items = []
      if (db) {
        items = await db.collection('gallery').find({}).sort({ order: 1, createdAt: 1 }).toArray()
      } else {
        items = readBackupData('gallery').sort((a, b) => (a.order || 0) - (b.order || 0))
      }
      return handleCORS(NextResponse.json(items.map(({_id, ...r}) => r)))
    }
    if (route === '/gallery' && method === 'POST') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json()
      const doc = { id: uuidv4(), createdAt: new Date().toISOString(), order: 999, link: '', ...body }
      if (db) {
        await db.collection('gallery').insertOne(doc)
      } else {
        const localData = readBackupData('gallery')
        localData.push(doc)
        writeBackupData('gallery', localData)
      }
      const { _id, ...rest } = doc
      return handleCORS(NextResponse.json(rest))
    }
    if (route.startsWith('/gallery/') && method === 'PUT') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      const body = await request.json()
      delete body._id; delete body.id
      if (db) {
        await db.collection('gallery').updateOne({ id }, { $set: body })
      } else {
        const localData = readBackupData('gallery')
        const idx = localData.findIndex(g => g.id === id)
        if (idx !== -1) {
          localData[idx] = { ...localData[idx], ...body }
          writeBackupData('gallery', localData)
        }
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }
    if (route.startsWith('/gallery/') && method === 'DELETE') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = route.split('/')[2]
      if (db) {
        await db.collection('gallery').deleteOne({ id })
      } else {
        const localData = readBackupData('gallery')
        const filtered = localData.filter(g => g.id !== id)
        writeBackupData('gallery', filtered)
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // SETTINGS
    if (route === '/settings' && method === 'GET') {
      let s = null
      if (db) {
        s = await db.collection('settings').findOne({ id: 'main' })
      } else {
        const localData = readBackupData('settings')
        s = localData.find(st => st.id === 'main')
      }
      if (!s) return handleCORS(NextResponse.json({}))
      const { _id, ...rest } = s
      return handleCORS(NextResponse.json(rest))
    }

    if (route === '/settings' && method === 'PUT') {
      if (!isAuthed(request)) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const body = await request.json()
      delete body._id
      if (db) {
        await db.collection('settings').updateOne({ id: 'main' }, { $set: body }, { upsert: true })
      } else {
        const localData = readBackupData('settings')
        const idx = localData.findIndex(st => st.id === 'main')
        if (idx !== -1) {
          localData[idx] = { ...localData[idx], ...body }
        } else {
          localData.push({ id: 'main', ...body })
        }
        writeBackupData('settings', localData)
      }
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // AUTH
    if (route === '/auth/login' && method === 'POST') {
      const { email, password } = await request.json()
      if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
        return handleCORS(NextResponse.json({ token: ADMIN_TOKEN, email }))
      }
      return handleCORS(NextResponse.json({ error: 'Invalid credentials' }, { status: 401 }))
    }

    return handleCORS(NextResponse.json({ error: `Route ${route} not found` }, { status: 404 }))
  } catch (error) {
    console.error('API Error:', error)
    return handleCORS(NextResponse.json({ error: 'Internal server error', detail: error.message }, { status: 500 }))
  }
}

export const GET = handleRoute
export const POST = handleRoute
export const PUT = handleRoute
export const DELETE = handleRoute
export const PATCH = handleRoute
