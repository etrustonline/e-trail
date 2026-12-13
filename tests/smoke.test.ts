import {test,expect} from 'bun:test';
import {Actions} from '../server/src/actions';
test('rejects invalid generation request',()=>expect(Actions.generateTryOn.request.safeParse({}).success).toBe(false));
test('rejects unsupported garment type',()=>expect(Actions.generateTryOn.request.safeParse({modelBase64:'a'.repeat(120),garmentBase64:'a'.repeat(120),modelMime:'image/png',garmentMime:'image/png',dressName:'test',fashnCategory:'bad'}).success).toBe(false));
