import {describe,it,expect,vi,afterEach} from 'vitest';
import {sameOrigin} from '../src/lib/server';
afterEach(()=>vi.unstubAllEnvs());
describe('owned production origins',()=>{
 it('accepts apex and www but rejects lookalikes and unrelated origins',()=>{
  vi.stubEnv('NEXT_PUBLIC_SITE_URL','https://www.gtehair.co.uk');
  for(const origin of ['https://www.gtehair.co.uk','https://gtehair.co.uk']) expect(()=>sameOrigin(new Request('https://www.gtehair.co.uk/api/admin/save',{headers:{origin}}))).not.toThrow();
  for(const origin of ['https://gtehair.co.uk.evil.example','http://gtehair.co.uk','https://example.com']) expect(()=>sameOrigin(new Request('https://www.gtehair.co.uk/api/admin/save',{headers:{origin}}))).toThrow();
 });
});
