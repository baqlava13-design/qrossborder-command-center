const express=require('express'), {Pool}=require('pg'), helmet=require('helmet'), crypto=require('crypto');
const password = process.env.ADMIN_PASSWORD;

const errors = [];

if (!password) {
  errors.push('ADMIN_PASSWORD is missing');
} else if (password.length < 12) {
  errors.push('ADMIN_PASSWORD is too short');
}

if (!process.env.DATABASE_URL) {
  errors.push('DATABASE_URL is missing');
}

if (errors.length > 0) {
  throw new Error(errors.join(' | '));
}

console.log('Environment variables validated successfully');
const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'"],imgSrc:["'self'","data:"]}}}));
app.use(express.json({limit:'100kb'}));app.use(express.static('public'));
const ops = require('./operations')(app,pool,password);
app.use('/api',(req,res,next)=>req.actor?.role==='admin'?next():res.sendStatus(403));
const specs={companies:['name','website','industry','status','notes'],contacts:['name','company_id','email','phone','role'],opportunities:['name','company_id','stage','hours','rate','next_date','notes'],partners:['name','email','country','level','skills','hours','status','notes','phone','city','linkedin','job_title','education','experience_years','employment_history','written_dutch','spoken_dutch','other_languages','competencies','software','working_days','available_date','time_zone','desired_rate','agreed_rate','interview_notes','assessment','references_notes','business_registration','contract_status','consent_date','retention_date','source','follow_up_date'],requirements:['name','company_id','skills','hours','status','notes'],assignments:['name','company_id','partner_id','requirement_id','hours','rate','commission','model','status','start_date'],tasks:['name','company_id','partner_id','assignment_id','due_date','status','notes'],activities:['name','company_id','contact_id','notes','activity_date']};
specs.companies.push('potential'); specs.partners.push('potential','services','schedule'); specs.requirements.push('services','competencies','software','level','schedule','start_date','rate');
const schema=`CREATE TABLE IF NOT EXISTS companies(id serial primary key,name text not null,website text,industry text,status text,notes text);
CREATE TABLE IF NOT EXISTS contacts(id serial primary key,name text not null,company_id integer references companies,email text,phone text,role text);
CREATE TABLE IF NOT EXISTS opportunities(id serial primary key,name text not null,company_id integer references companies,stage text,hours numeric check(hours>=0),rate numeric check(rate>=0),next_date date,notes text);
CREATE TABLE IF NOT EXISTS partners(id serial primary key,name text not null,email text,country text,level text,skills text,hours numeric check(hours>=0),status text,notes text);
CREATE TABLE IF NOT EXISTS requirements(id serial primary key,name text not null,company_id integer references companies,skills text,hours numeric check(hours>=0),status text,notes text);
CREATE TABLE IF NOT EXISTS assignments(id serial primary key,name text not null,company_id integer references companies,partner_id integer references partners,requirement_id integer references requirements,hours numeric check(hours>=0),rate numeric check(rate>=0),commission numeric check(commission between 0 and 100),model text,status text,start_date date);
CREATE TABLE IF NOT EXISTS tasks(id serial primary key,name text not null,company_id integer references companies,partner_id integer references partners,assignment_id integer references assignments,due_date date,status text,notes text);
CREATE TABLE IF NOT EXISTS activities(id serial primary key,name text not null,company_id integer references companies,contact_id integer references contacts,notes text,activity_date date);
CREATE TABLE IF NOT EXISTS audit_log(id bigserial primary key,entity text,record_id integer,action text,created_at timestamptz default now());
ALTER TABLE partners ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS linkedin text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS job_title text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS education text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS experience_years numeric;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS employment_history text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS written_dutch text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS spoken_dutch text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS other_languages text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS competencies text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS software text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS working_days text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS available_date date;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS time_zone text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS desired_rate numeric;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS agreed_rate numeric;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS interview_notes text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS assessment text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS references_notes text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS business_registration text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS contract_status text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS consent_date date;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS retention_date date;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS source text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS follow_up_date date;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS potential text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS potential text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS services text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS schedule text;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS services text;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS competencies text;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS software text;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS level text;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS schedule text;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS start_date date;
ALTER TABLE requirements ADD COLUMN IF NOT EXISTS rate numeric;
CREATE TABLE IF NOT EXISTS partner_documents(id serial primary key, partner_id integer not null references partners on delete cascade, filename text not null, content bytea not null, created_at timestamptz default now());`;;
app.get('/api/data',async(req,res,next)=>{try{let out={};for(const t of Object.keys(specs))out[t]=(await pool.query(`select ${t==='partners'?'id,'+specs[t].join(','):'*'} from ${t} order by id desc`)).rows;res.json(out)}catch(e){next(e)}});
app.get('/api/partners/:id/documents',async(req,res,next)=>{try{res.json((await pool.query('select id,filename,created_at,octet_length(content) as size from partner_documents where partner_id=$1 order by id desc',[req.params.id])).rows)}catch(e){next(e)}});
app.post('/api/partners/:id/documents',express.raw({type:'application/pdf',limit:'10mb'}),async(req,res,next)=>{try{if(!Buffer.isBuffer(req.body)||req.body.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'PDF required'});const name=String(req.query.filename||'CV.pdf').replace(/[^a-zA-Z0-9_. -]/g,'_').slice(0,150);await pool.query('insert into partner_documents(partner_id,filename,content) values($1,$2,$3)',[req.params.id,name,req.body]);res.sendStatus(201)}catch(e){next(e)}});
app.get('/api/partners/:id/documents/:doc',async(req,res,next)=>{try{const r=(await pool.query('select filename,content from partner_documents where partner_id=$1 and id=$2',[req.params.id,req.params.doc])).rows[0];if(!r)return res.sendStatus(404);res.attachment(r.filename);res.type('application/pdf').send(r.content)}catch(e){next(e)}});
app.delete('/api/partners/:id/documents/:doc',async(req,res,next)=>{try{await pool.query('delete from partner_documents where partner_id=$1 and id=$2',[req.params.id,req.params.doc]);res.sendStatus(204)}catch(e){next(e)}});
app.delete('/api/partners/:id',async(req,res,next)=>{try{await pool.query('delete from partners where id=$1',[req.params.id]);res.sendStatus(204)}catch(e){next(e)}});
// Atomic commercial interaction: history and next action are saved together.
app.post('/api/commercial/contact',async(req,res,next)=>{
 const {opportunity_id,stage,next_date,notes,channel}=req.body;
 const stages=['New lead','Contacted','Qualified','Meeting','Proposal','Negotiation','Won','Lost'];
 if(!Number.isInteger(opportunity_id)||!stages.includes(stage)||!['Call','Email','Meeting','Other'].includes(channel)||typeof notes!=='string'||!notes.trim()||notes.length>10000||(!['Won','Lost'].includes(stage)&&!/^\d{4}-\d{2}-\d{2}$/.test(next_date||'')))return res.status(400).json({error:'Select a stage, enter notes and schedule the next action.'});
 let c;try{c=await pool.connect();await c.query('BEGIN');const o=(await c.query('select * from opportunities where id=$1 for update',[opportunity_id])).rows[0];if(!o||!o.company_id){await c.query('ROLLBACK');return res.status(400).json({error:'Link this opportunity to a company first.'})}
 await c.query('update opportunities set stage=$1,next_date=$2 where id=$3',[stage,['Won','Lost'].includes(stage)?null:next_date,opportunity_id]);
 const a=(await c.query("insert into activities(name,company_id,notes,activity_date) values($1,$2,$3,(now() at time zone 'Europe/Amsterdam')::date) returning id",[channel+' · '+o.name,o.company_id,notes.trim()])).rows[0];
 await c.query("insert into audit_log(entity,record_id,action) values('opportunities',$1,'contact logged'),('activities',$2,'create')",[opportunity_id,a.id]);await c.query('COMMIT');res.json({id:a.id});
 }catch(e){if(c)await c.query('ROLLBACK');next(e)}finally{if(c)c.release()}
});
app.post('/api/commercial/prospect',async(req,res,next)=>{const {name,contact,email,phone,next_date,notes}=req.body;if(typeof name!=='string'||!name.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(next_date||''))return res.status(400).json({error:'Company and follow-up date required'});let c;try{c=await pool.connect();await c.query('BEGIN');const {id}=(await c.query("insert into companies(name,status,notes) values($1,'Prospect',$2) returning id",[name.trim(),notes||null])).rows[0];if(contact||email||phone)await c.query('insert into contacts(name,company_id,email,phone) values($1,$2,$3,$4)',[contact||name,id,email||null,phone||null]);const o=(await c.query("insert into opportunities(name,company_id,stage,rate,next_date) values($1,$2,'New lead',19.99,$3) returning id",[contact||name,id,next_date])).rows[0];await c.query("insert into audit_log(entity,record_id,action) values('companies',$1,'create'),('opportunities',$2,'create')",[id,o.id]);await c.query('COMMIT');res.json({id})}catch(e){if(c)await c.query('ROLLBACK');next(e)}finally{if(c)c.release()}});
app.patch('/api/potential/:table/:id',async(req,res,next)=>{const t=req.params.table;const allowed=t==='companies'?['High','Medium','Low','Unsuitable','Unassessed']:t==='partners'?['Excellent','Good','Developing','Unsuitable','Unassessed']:[];if(!allowed.includes(req.body.potential))return res.sendStatus(400);try{const r=await pool.query(`update ${t} set potential=$1 where id=$2 returning id`,[req.body.potential,req.params.id]);if(!r.rowCount)return res.sendStatus(404);res.json(r.rows[0])}catch(e){next(e)}});
app.post('/api/:table',save);app.put('/api/:table/:id',save);
async function save(req,res,next){const t=req.params.table,fields=Object.hasOwn(specs,t)?specs[t].filter(k=>!req.params.id||Object.hasOwn(req.body,k)):null;if(!fields)return res.sendStatus(404);if(typeof req.body.name!=='string'||!req.body.name.trim())return res.status(400).json({error:'Name is required'});const values=fields.map(k=>req.body[k]===''||req.body[k]===undefined?null:req.body[k]);let c;try{c=await pool.connect();await c.query('BEGIN');let q=req.params.id?`update ${t} set ${fields.map((k,i)=>k+'=$'+(i+1)).join(',')} where id=$${fields.length+1} returning id`:`insert into ${t} (${fields.join(',')}) values (${fields.map((k,i)=>'$'+(i+1)).join(',')}) returning id`;let r=await c.query(q,req.params.id?[...values,req.params.id]:values);if(!r.rowCount){await c.query('ROLLBACK');return res.sendStatus(404)}await c.query('insert into audit_log(entity,record_id,action) values($1,$2,$3)',[t,r.rows[0].id,req.params.id?'update':'create']);await c.query('COMMIT');res.json(r.rows[0])}catch(e){if(c)await c.query('ROLLBACK');next(e)}finally{if(c)c.release()}}
app.use((e,req,res,next)=>{console.error(e.message);res.status(400).json({error:'Unable to save or load record. Check values and linked records.'})});
pool.query(schema).then(()=>ops.init()).then(()=>{ console.log('Database schema initialized successfully'); const port = process.env.PORT || 3000; return app.listen(port,'0.0.0.0',()=>console.log('Server listening on port '+port)); }).catch(e=>{console.error(e);process.exit(1)});
