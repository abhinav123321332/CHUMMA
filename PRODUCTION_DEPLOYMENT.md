# 🚀 Complete Deployment Guide - RVM Hybrid System

## 📋 Overview

Deploy your complete RVM Hybrid System to production with:
- Frontend: Vercel (already deployed at greenark-xi.vercel.app)
- Backend: Render.com
- YOLO Server: Render.com
- Database: Supabase (already configured)

**Total Time:** ~30-40 minutes  
**Cost:** $0-7/month

---

## 🎯 Deployment Strategy

```
Frontend (Vercel)     ←  Already Live
     ↓
Backend (Render)      ←  New Deployment
     ↓
YOLO Server (Render)  ←  New Deployment
     ↓
Database (Supabase)   ←  Migration Only
```

---

## STEP 1: Prepare GitHub Repositories (10 min)

### A. Create Backend Repo

```bash
# 1. Create new GitHub repo called 'rvm-backend'
# 2. Push backend code

cd rvm-backend
git init
git add .
git commit -m "Initial backend setup"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/rvm-backend.git
git push -u origin main
```

### B. Create/Update YOLO Repo

```bash
# 1. Modify app.py port to 8000 (if not done)
cd Yolo-plastic-metal-main

# Edit app.py line 212
sed -i 's/port=5000/port=8000/g' app.py

# 2. Push to GitHub
git init
git add .
git commit -m "YOLO server for RVM"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/yolo-plastic-metal.git
git push -u origin main
```

### C. Update Frontend Repo

```bash
# Your frontend is already on GitHub (connected to Vercel)
# Just add the new files

cd your-app-builder-main

# Copy new files
cp /path/to/outputs/frontend/src/services/slotService.ts src/services/
cp /path/to/outputs/frontend/src/components/machine/QuickDropMode.tsx src/components/machine/
cp /path/to/outputs/frontend/src/components/machine/SlotStatus.tsx src/components/machine/
cp /path/to/outputs/frontend/src/pages/Machine.tsx src/pages/

# Commit changes
git add .
git commit -m "Add hybrid multi-slot system"
git push
```

---

## STEP 2: Deploy YOLO Server to Render (10 min)

### A. Create Web Service

1. Go to [render.com](https://render.com)
2. Click "New +" → "Web Service"
3. Connect your `yolo-plastic-metal` GitHub repo

### B. Configure Service

**Settings:**
```
Name: rvm-yolo-server
Region: Oregon (or closest to you)
Branch: main
Root Directory: (leave blank)
Runtime: Python 3
Build Command: pip install -r requirements.txt
Start Command: python app.py
```

### C. Select Instance Type

**⚠️ Important:** YOLO model requires at least 2GB RAM

**Option 1: Paid ($7/month)**
```
Instance Type: Standard (2GB RAM)
✅ Recommended for production
```

**Option 2: Free (if you optimize)**
```
Instance Type: Free (512MB RAM)
⚠️  May crash due to YOLO model size
Requires model optimization
```

### D. Environment Variables

Add these in Render dashboard:
```
PYTHON_VERSION=3.11
```

### E. Deploy

1. Click "Create Web Service"
2. Wait 5-10 minutes for build
3. Copy URL (e.g., `https://rvm-yolo-server.onrender.com`)

### F. Test Deployment

```bash
curl https://rvm-yolo-server.onrender.com/
# Expected: "YOLO Plastic vs Metal Classifier API"
```

---

## STEP 3: Deploy Backend Server to Render (10 min)

### A. Create Web Service

1. Go to [render.com](https://render.com)
2. Click "New +" → "Web Service"
3. Connect your `rvm-backend` GitHub repo

### B. Configure Service

**Settings:**
```
Name: rvm-backend
Region: Same as YOLO server
Branch: main
Root Directory: (leave blank)
Runtime: Python 3
Build Command: pip install -r requirements.txt
Start Command: python server.py
```

### C. Select Instance Type

```
Instance Type: Free (512MB RAM)
✅ Backend is lightweight, free tier works fine
```

### D. Environment Variables

Add these in Render dashboard:
```
YOLO_SERVER_URL=https://rvm-yolo-server.onrender.com
SUPABASE_URL=your-supabase-project-url
SUPABASE_KEY=your-supabase-service-role-key
PYTHON_VERSION=3.11
```

**To get Supabase keys:**
1. Go to Supabase Dashboard
2. Project Settings → API
3. Copy `URL` and `service_role` key

### E. Deploy

1. Click "Create Web Service"
2. Wait 3-5 minutes for build
3. Copy URL (e.g., `https://rvm-backend.onrender.com`)

### F. Test Deployment

```bash
curl https://rvm-backend.onrender.com/health

# Expected:
# {
#   "backend": "healthy",
#   "yolo_server": "connected",
#   "machines": [],
#   "queue_length": 0
# }
```

---

## STEP 4: Run Supabase Migration (5 min)

### A. Open Supabase SQL Editor

1. Go to your Supabase Dashboard
2. SQL Editor (left sidebar)
3. Click "New query"

### B. Run Migration SQL

Copy and paste this SQL:

```sql
-- Create slots table
CREATE TABLE IF NOT EXISTS slots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slot_number INTEGER NOT NULL,
    machine_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'free',
    user_id UUID REFERENCES auth.users(id),
    session_id UUID,
    assigned_at TIMESTAMPTZ,
    deposited_at TIMESTAMPTZ,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(machine_name, slot_number)
);

-- Create batch queue table
CREATE TABLE IF NOT EXISTS batch_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slot_id UUID REFERENCES slots(id),
    machine_name TEXT NOT NULL,
    slot_number INTEGER NOT NULL,
    user_id UUID REFERENCES auth.users(id),
    status TEXT NOT NULL DEFAULT 'pending',
    material TEXT,
    confidence REAL,
    points INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_slots_machine_status ON slots(machine_name, status);
CREATE INDEX IF NOT EXISTS idx_batch_queue_status ON batch_queue(status, created_at);

-- Enable Row Level Security
ALTER TABLE slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE batch_queue ENABLE ROW LEVEL SECURITY;

-- RLS Policies for slots
DROP POLICY IF EXISTS "Users can view their own slots" ON slots;
CREATE POLICY "Users can view their own slots"
    ON slots FOR SELECT
    USING (auth.uid() = user_id OR status = 'free');

DROP POLICY IF EXISTS "Service role can manage slots" ON slots;
CREATE POLICY "Service role can manage slots"
    ON slots FOR ALL
    USING (true);

-- RLS Policies for batch_queue
DROP POLICY IF EXISTS "Users can view their own batch queue" ON batch_queue;
CREATE POLICY "Users can view their own batch queue"
    ON batch_queue FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role can manage batch queue" ON batch_queue;
CREATE POLICY "Service role can manage batch queue"
    ON batch_queue FOR ALL
    USING (true);
```

### C. Run Query

Click "Run" or press Ctrl+Enter

### D. Verify Tables

1. Go to Table Editor (left sidebar)
2. Check that `slots` and `batch_queue` tables exist

---

## STEP 5: Update Frontend on Vercel (5 min)

### A. Update Environment Variables

1. Go to Vercel Dashboard
2. Your Project → Settings → Environment Variables
3. Add/Update:

```
VITE_BACKEND_URL=https://rvm-backend.onrender.com
```

### B. Redeploy

**Option 1: Auto-deploy (Recommended)**
- Your git push from Step 1C will trigger auto-deploy
- Wait 2-3 minutes

**Option 2: Manual deploy**
1. Vercel Dashboard → Deployments
2. Click "..." next to latest deployment
3. Click "Redeploy"

### C. Verify Deployment

1. Visit https://greenark-xi.vercel.app
2. Check browser console for errors
3. Try connecting to a machine

---

## STEP 6: Test Complete System (10 min)

### Test Checklist

```bash
# 1. Test YOLO Server
curl https://rvm-yolo-server.onrender.com/
# ✅ Should return: "YOLO Plastic vs Metal Classifier API"

# 2. Test Backend Health
curl https://rvm-backend.onrender.com/health
# ✅ Should return: {"backend":"healthy","yolo_server":"connected"...}

# 3. Test Slot Request
curl -X POST https://rvm-backend.onrender.com/api/request-slot \
  -H "Content-Type: application/json" \
  -d '{"machine_name":"RVM-001","user_id":"test","session_id":"s1"}'
# ✅ Should return: {"success":true,"slot_number":1,...}

# 4. Test Frontend
# Visit: https://greenark-xi.vercel.app/machine
# ✅ Connect to machine
# ✅ Switch to Quick Drop tab
# ✅ Request slot
# ✅ Confirm deposit
```

---

## 🎉 You're Live!

Your complete system is now deployed:

- ✅ Frontend: https://greenark-xi.vercel.app
- ✅ Backend: https://rvm-backend.onrender.com
- ✅ YOLO: https://rvm-yolo-server.onrender.com
- ✅ Database: Supabase (migrated)

---

## 📊 Post-Deployment Monitoring

### Check Service Health

```bash
# Backend health check
curl https://rvm-backend.onrender.com/health

# Check batch queue
curl https://rvm-backend.onrender.com/api/admin/batch-queue

# Check available slots
curl https://rvm-backend.onrender.com/api/available-slots/RVM-001
```

### Monitor Render Services

1. Go to Render Dashboard
2. Check "Metrics" for each service:
   - CPU usage
   - Memory usage
   - Request count
   - Response times

### Common Issues

**Issue: Render service sleeping**
- Free tier sleeps after 15 min inactivity
- First request takes 30-60 seconds to wake
- Solution: Upgrade to paid tier or use cron job to ping

**Issue: YOLO out of memory**
- Occurs on free tier (512MB RAM)
- Solution: Upgrade to Standard ($7/month)

**Issue: CORS errors**
- Backend needs CORS enabled (already done)
- Check Vercel domain is allowed

---

## 💰 Cost Breakdown

### Current Setup
```
Vercel (Frontend):        FREE
Supabase (Database):      FREE
Render Backend:           FREE
Render YOLO:              $7/month (2GB RAM)
─────────────────────────────────
TOTAL:                    $7/month
```

### Optimization (All Free)
```
Vercel (Frontend):        FREE
Supabase (Database):      FREE  
Render Backend:           FREE
Render YOLO:              FREE (with model optimization)
─────────────────────────────────
TOTAL:                    $0/month
```

---

## 🔧 Optimization Tips

### Make YOLO Work on Free Tier

**Option 1: Model Quantization**
```python
# Use smaller YOLO model
model = YOLO('yolov8n.pt')  # nano instead of full
```

**Option 2: Lazy Loading**
```python
# Load model on first request, not at startup
model = None

@app.route('/detect', methods=['POST'])
def detect():
    global model
    if model is None:
        model = YOLO('best.pt')
    # ... rest of code
```

**Option 3: External Storage**
```python
# Download model from S3/Cloudflare R2
import requests
model_url = "https://your-storage.com/best.pt"
response = requests.get(model_url)
with open('best.pt', 'wb') as f:
    f.write(response.content)
model = YOLO('best.pt')
```

---

## 🚨 Troubleshooting

### Backend Can't Connect to YOLO

**Check:**
1. YOLO_SERVER_URL is correct in Render env vars
2. YOLO service is running (check Render logs)
3. YOLO is not sleeping (ping it first)

**Fix:**
```bash
# Wake up YOLO
curl https://rvm-yolo-server.onrender.com/

# Then test backend
curl https://rvm-backend.onrender.com/health
```

### Frontend Not Connecting

**Check:**
1. VITE_BACKEND_URL in Vercel env vars
2. Browser console for errors
3. Network tab in DevTools

**Fix:**
1. Verify env var format (no trailing slash)
2. Redeploy Vercel
3. Clear browser cache

### Database Migration Failed

**Check:**
1. SQL syntax errors
2. Table already exists errors
3. Permission issues

**Fix:**
1. Drop existing tables if needed:
   ```sql
   DROP TABLE IF EXISTS batch_queue CASCADE;
   DROP TABLE IF EXISTS slots CASCADE;
   ```
2. Run migration again

---

## 📈 Scaling Considerations

### When You Outgrow Free Tier

**1. High Traffic (1000+ users/day)**
- Upgrade Render services to paid tier
- Add Redis for caching
- Use CDN for static assets

**2. Multiple Machines**
- Deploy multiple backend instances
- Use load balancer
- Shared database (Supabase)

**3. Global Deployment**
- Deploy to multiple regions
- Use Cloudflare for edge caching
- Geographic routing

---

## ✅ Final Checklist

Before announcing to users:

- [ ] All services deployed successfully
- [ ] Health checks passing
- [ ] Database migration completed
- [ ] Frontend environment variables updated
- [ ] Tested complete user flow
- [ ] Tested error scenarios
- [ ] Tested with multiple concurrent users
- [ ] Mobile responsiveness checked
- [ ] SSL certificates active (HTTPS)
- [ ] Monitoring setup
- [ ] Backup strategy in place

---

## 🎓 Next Steps

1. **Create Demo Video**
   - Record complete flow
   - Show both Quick Drop and Standard modes
   - Highlight 10x throughput improvement

2. **Prepare Presentation**
   - Problem statement
   - Solution architecture
   - Live demo
   - Impact metrics

3. **User Testing**
   - Invite 5-10 test users
   - Gather feedback
   - Fix any issues

4. **Launch Marketing**
   - Social media announcement
   - Email to institution admins
   - Demo at campus events

---

**Congratulations!** 🎉

Your RVM Hybrid System is now fully deployed and ready for production use!

For support, refer to:
- README.md
- INTEGRATION_GUIDE.md
- TESTING_GUIDE.md
