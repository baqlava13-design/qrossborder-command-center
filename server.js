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

console.log('Environment variables validated successfully');const password=process.env.ADMIN_PASSWORD; if(!password||password.length<12||!process.env.DATABASE_URL) throw Error('Set DATABASE_URL and ADMIN_PASSWORD (12+ characters)');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'"],imgSrc:["'self'","data:"]}}}));
app.use((req,res,next)=>{const expected=Buffer.from('admin:'+password);let actual=Buffer.from((req.headers.authorization||'').replace(/^Basic /i,''),'base64');if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected)){res.set('WWW-Authenticate','Basic realm="Qrossborder"');return res.status(401).send('Authentication required');}res.set('Cache-Control','no-store');next()});
app.use(express.json({limit:'100kb'}));app.use(express.static('public'));
const specs={companies:['name','website','industry','status','notes'],contacts:['name','company_id','email','phone','role'],opportunities:['name','company_id','stage','hours','rate','next_date','notes'],partners:['name','email','country','level','skills','hours','status','notes'],requirements:['name','company_id','skills','hours','status','notes'],assignments:['name','company_id','partner_id','requirement_id','hours','rate','commission','model','status','start_date'],tasks:['name','company_id','partner_id','assignment_id','due_date','status','notes'],activities:['name','company_id','contact_id','notes','activity_date']};
const schema=`CREATE TABLE IF NOT EXISTS companies(id serial primary key,name text not null,website text,industry text,status text,notes text);
CREATE TABLE IF NOT EXISTS contacts(id serial primary key,name text not null,company_id integer references companies,email text,phone text,role text);
CREATE TABLE IF NOT EXISTS opportunities(id serial primary key,name text not null,company_id integer references companies,stage text,hours numeric check(hours>=0),rate numeric check(rate>=0),next_date date,notes text);
CREATE TABLE IF NOT EXISTS partners(id serial primary key,name text not null,email text,country text,level text,skills text,hours numeric check(hours>=0),status text,notes text);
CREATE TABLE IF NOT EXISTS requirements(id serial primary key,name text not null,company_id integer references companies,skills text,hours numeric check(hours>=0),status text,notes text);
CREATE TABLE IF NOT EXISTS assignments(id serial primary key,name text not null,company_id integer references companies,partner_id integer references partners,requirement_id integer references requirements,hours numeric check(hours>=0),rate numeric check(rate>=0),commission numeric check(commission between 0 and 100),model text,status text,start_date date);
CREATE TABLE IF NOT EXISTS tasks(id serial primary key,name text not null,company_id integer references companies,partner_id integer references partners,assignment_id integer references assignments,due_date date,status text,notes text);
CREATE TABLE IF NOT EXISTS activities(id serial primary key,name text not null,company_id integer references companies,contact_id integer references contacts,notes text,activity_date date);
CREATE TABLE IF NOT EXISTS audit_log(id bigserial primary key,entity text,record_id integer,action text,created_at timestamptz default now());`;
app.get('/api/data',async(req,res,next)=>{try{let out={};for(const t of Object.keys(specs))out[t]=(await pool.query(`select * from ${t} order by id desc`)).rows;res.json(out)}catch(e){next(e)}});
app.post('/api/:table',save);app.put('/api/:table/:id',save);
async function save(req,res,next){const t=req.params.table,fields=specs[t];if(!fields)return res.sendStatus(404);if(typeof req.body.name!=='string'||!req.body.name.trim())return res.status(400).json({error:'Name is required'});const values=fields.map(k=>req.body[k]===''||req.body[k]===undefined?null:req.body[k]);let c;try{c=await pool.connect();await c.query('BEGIN');let q=req.params.id?`update ${t} set ${fields.map((k,i)=>k+'=$'+(i+1)).join(',')} where id=$${fields.length+1} returning id`:`insert into ${t} (${fields.join(',')}) values (${fields.map((k,i)=>'$'+(i+1)).join(',')}) returning id`;let r=await c.query(q,req.params.id?[...values,req.params.id]:values);if(!r.rowCount){await c.query('ROLLBACK');return res.sendStatus(404)}await c.query('insert into audit_log(entity,record_id,action) values($1,$2,$3)',[t,r.rows[0].id,req.params.id?'update':'create']);await c.query('COMMIT');res.json(r.rows[0])}catch(e){if(c)await c.query('ROLLBACK');next(e)}finally{if(c)c.release()}}
app.use((e,req,res,next)=>{console.error(e.message);res.status(400).json({error:'Unable to save or load record. Check values and linked records.'})});
pool.query(schema).then(()=>app.listen(process.env.PORT||3000,'0.0.0.0')).catch(e=>{console.error(e);process.exit(1)});
