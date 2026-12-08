import test from 'node:test';
import assert from 'node:assert/strict';
import {integrations,integrationDecision as decide} from '../netlify/lib/integration-registry.mjs';
const local={installed:true,licenseReviewed:true,zeroPaidApi:true,isolated:true,egressRestricted:true};
const cloud={...local,freeQuotaVerified:true,noPaidFallback:true,ownerApproved:true};
test('catalog unique and never claims installation',()=>{assert.equal(new Set(integrations.map(x=>x.id)).size,integrations.length);assert.ok(integrations.every(x=>x.status==='candidate'));assert.ok(Object.isFrozen(integrations));});
test('unverified provider and unknown classification fail closed',()=>{assert.equal(decide({id:'classai',classification:'public',attestation:cloud}).decision,'deny');assert.equal(decide({id:'ollama',classification:'unknown',attestation:local}).decision,'deny');});
test('local requires explicit isolation and review',()=>{assert.equal(decide({id:'ollama',classification:'confidential'}).decision,'deny');assert.equal(decide({id:'ollama',classification:'confidential',attestation:{...local,egressRestricted:false}}).decision,'deny');assert.equal(decide({id:'ollama',classification:'confidential',attestation:local}).decision,'eligible-for-local-review');});
test('cloud only public and confirmed free',()=>{assert.equal(decide({id:'ideogram',classification:'internal',attestation:cloud}).decision,'deny');assert.equal(decide({id:'ideogram',classification:'public',attestation:{...cloud,noPaidFallback:false}}).decision,'deny');assert.equal(decide({id:'ideogram',classification:'public',attestation:cloud}).decision,'eligible-for-cloud-review');});
