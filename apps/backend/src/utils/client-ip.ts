import type { IncomingMessage } from 'http'
import { isIP } from 'net'
import proxyaddr from 'proxy-addr'
import { ipKeyGenerator } from 'express-rate-limit'
import { config } from '../config'

export const trustProxy = proxyaddr.compile(config.TRUST_PROXY);

export const clientIpKey = (request: IncomingMessage): string => {
    const address = proxyaddr(request, trustProxy);
    const ip = isIP(address) ? address : request.socket.remoteAddress;
    return ip ? ipKeyGenerator(ip) : 'unknown';
};
