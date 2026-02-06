'use strict';

const { TextDecoder } = require('util');

const decoder = new TextDecoder();

function bytesToUuid(bytes) {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

function parseAddress(buffer, offset) {
  const addrType = buffer[offset];
  if (addrType === 1) {
    const host = Array.from(buffer.subarray(offset + 1, offset + 5)).join('.');
    return { host, nextIndex: offset + 5 };
  }

  if (addrType === 2) {
    const len = buffer[offset + 1];
    const start = offset + 2;
    const end = start + len;
    const host = decoder.decode(buffer.subarray(start, end));
    return { host, nextIndex: end };
  }

  if (addrType === 3) {
    const addrBytes = buffer.subarray(offset + 1, offset + 17);
    const parts = [];
    for (let i = 0; i < 16; i += 2) {
      parts.push(addrBytes.readUInt16BE(i).toString(16));
    }
    return { host: parts.join(':'), nextIndex: offset + 17 };
  }

  return { error: `Unknown address type: ${addrType}` };
}

function parseVlessHeader(buffer) {
  if (buffer.length < 24) {
    return { hasError: true, msg: 'Data too short' };
  }

  const version = buffer[0];
  const userId = bytesToUuid(buffer.subarray(1, 17));
  const optLen = buffer[17];
  const cmdIndex = 18 + optLen;
  const cmd = buffer[cmdIndex];

  if (cmd !== 1) {
    return { hasError: true, msg: `Unsupported CMD: ${cmd}` };
  }

  const portIndex = cmdIndex + 1;
  const port = buffer.readUInt16BE(portIndex);
  const addrIndex = portIndex + 2;
  const addrResult = parseAddress(buffer, addrIndex);
  if (addrResult.error) {
    return { hasError: true, msg: addrResult.error };
  }

  return {
    hasError: false,
    version,
    userId,
    port,
    hostname: addrResult.host,
    rawIndex: addrResult.nextIndex,
  };
}

module.exports = {
  parseVlessHeader,
};
