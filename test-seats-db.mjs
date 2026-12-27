// Local only: npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec('create table events(free_registration_enabled boolean);insert into events values(true),(false)')
await db.exec(fs.readFileSync('supabase/migrations/20261227210000_seat_layout.sql','utf8'))
assert.equal((await db.query('select * from events where seat_columns=0 and not seat_aisle')).rows.length,2)
for(const patch of ['seat_columns=1','seat_columns=31','seat_aisle=true','seat_columns=10']){
 await assert.rejects(db.exec('update events set '+patch))
}
await db.exec('update events set seat_columns=10,seat_aisle=true where not free_registration_enabled')
await assert.rejects(db.exec('update events set free_registration_enabled=true'))
console.log('PASS default off, range, aisle, free registration')
await db.close()
