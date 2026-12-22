const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
// Extract the actual parser from the HTML so tests exercise the shipped application.
const html = fs.readFileSync(__dirname + '/transfer_desk_tested.html', 'utf8');
const script = html.split('<script>')[1].split('</script>')[0];
const parserSource = script.slice(script.indexOf('function parse(raw){'), script.indexOf('function el(tag'));
const parse = vm.runInNewContext(parserSource + '\nparse');
const log = (requests, transfers, ids=[]) => [
  ...requests.flatMap((name,i) => [name, ...(ids[i] ? [`request id is ${ids[i]} (1 file(s))`] : [])]),
  'Connected to host', 'Multiple Get AUDIT_*.pdf from host to the directory report',
  ...transfers.map(name=>name+'.pdf'), `Transferred ${transfers.length} files from host`
].join('\n');

test('PASS: all named files match',()=>{
 const r=parse(log(['AUDIT_A','AUDIT_B'],['AUDIT_B','AUDIT_A'],['JOB1','JOB2']));
 assert.equal(r.state,'pass');assert.equal(r.missing,0);assert.equal(r.extra,0);
});
test('PASS: duplicate requests matched by duplicate transfers',()=>{
 const r=parse(log(['AUDIT_A','AUDIT_A'],['AUDIT_A','AUDIT_A']));
 assert.equal(r.state,'pass');assert.equal(r.rows.length,2);
});
test('FAIL: missing requested file',()=>{
 const r=parse(log(['AUDIT_A','AUDIT_B'],['AUDIT_A']));
 assert.equal(r.state,'fail');assert.equal(r.missing,1);
});
test('FAIL: unexpected transferred file',()=>{
 const r=parse(log(['AUDIT_A'],['AUDIT_A','AUDIT_X']));
 assert.equal(r.state,'fail');assert.equal(r.extra,1);
});
test('FAIL: duplicate request cannot be satisfied by one transfer',()=>{
 const r=parse(log(['AUDIT_A','AUDIT_A'],['AUDIT_A']));
 assert.equal(r.state,'fail');assert.equal(r.missing,1);
});
test('FAIL: request IDs and transferred file counts differ',()=>{
 const r=parse(log([],['AUDIT_A'],[]).replace('Connected to host','request id is JOB1\nrequest id is JOB2\nConnected to host'));
 assert.equal(r.state,'fail');
});
test('UNVERIFIED: equal counts without requested filenames',()=>{
 const r=parse(log([],['AUDIT_A']).replace('Connected to host','request id is JOB1\nConnected to host'));
 assert.equal(r.state,'unverified');
});
test('UNVERIFIED: empty log',()=>assert.equal(parse('').state,'unverified'));
test('UNVERIFIED: named files match but request ID count differs',()=>{
 const r=parse(log(['AUDIT_A','AUDIT_B'],['AUDIT_A','AUDIT_B'],['JOB1']));
 assert.equal(r.state,'unverified');
});
test('filename matching is case insensitive',()=>assert.equal(parse(log(['AUDIT_A'],['audit_a'])).state,'pass'));
test('negative connection message does not switch parser sections',()=>{
 const r=parse('Not connected to host\nAUDIT_A\nConnected to host\nMultiple Get AUDIT_*.pdf from host to the directory report\nAUDIT_A.pdf');
 assert.equal(r.state,'pass');
});
