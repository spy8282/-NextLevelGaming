import { authDestination } from './auth.guard';

describe('authentication return paths', () => {
  it('keeps intended local routes for the signed-in role', () => {
    expect(authDestination('Customer', '/customer/bookings/11111111-1111-1111-1111-111111111111')).toBe('/customer/bookings/11111111-1111-1111-1111-111111111111');
    expect(authDestination('Customer', '/customer?screen=2#booking')).toBe('/customer?screen=2#booking');
    expect(authDestination('Admin', '/admin/games')).toBe('/admin/games');
  });

  it('falls back to the role dashboard for external, malformed, or incompatible requests', () => {
    for (const target of ['https://example.com', '//example.com', '/\\example.com', '/customer/%2F%2Fexample.com', '/customer?bad=%', '/admin']) {
      expect(authDestination('Customer', target)).toBe('/customer');
    }
    expect(authDestination('Admin', '/customer/bookings')).toBe('/admin');
  });
});
