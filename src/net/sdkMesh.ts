import {
  MeshServices, MessagePriority, OfflineProtocol, requestMeshPermissionsForConfig,
  type ProtocolConfig, type ProtocolEvent,
} from '@offline-protocol/mesh-sdk';
import { PermissionsAndroid, Platform } from 'react-native';
import { log } from '../dev/log';
import { ascii, fromBase64, toBase64 } from './bytes';
import {
  MeshDenied, NoAnswer, SERVICE, type Answer, type Mesh, type MeshHandlers, type Urgency,
} from './mesh';

const APP_LABEL = 'lurkwood';
const PROFILE = 'trainer';

const config: ProtocolConfig = {
  appLabel: APP_LABEL,
  profile: PROFILE,
  transports: {
    // The digest lets an iPhone say how near an Android phone is.
    ble: { enabled: true, advertiseNodeHash: true },
    internet: { enabled: false },
  },
  androidNotification: {
    title: 'Lurkwood',
    text: 'Your Snatchlings are roaming nearby',
    channelName: 'Roaming',
    channelDescription: 'Lets nearby trainers meet your Snatchlings while the game is closed',
  },
} as ProtocolConfig;

const parse = (s: string): any => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

/** The game's mesh over the Offline Protocol SDK, Bluetooth only. */
export class SdkMesh implements Mesh {
  private protocol: OfflineProtocol | null = null;
  private services = new MeshServices();
  private waiting = new Map<string, (a: Answer) => void>();
  private key = '';

  async start(h: MeshHandlers): Promise<string> {
    const asked = await requestMeshPermissionsForConfig(config);
    if (!asked.granted) throw new MeshDenied('Bluetooth permission refused');
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as any);
    }
    const p = new OfflineProtocol(config);
    this.protocol = p;
    const on = <T extends ProtocolEvent['type']>(
      type: T, f: (e: Extract<ProtocolEvent, { type: T }>) => void,
    ) => p.on(type, f as (e: ProtocolEvent) => void);

    on('neighbor_discovered', e => {
      log('neighbour', e.peer_id.slice(0, 12), e.transport, e.rssi ?? '');
      h.linked(e.peer_id);
    });
    on('neighbor_lost', e => {
      log('neighbour lost', e.peer_id.slice(0, 12));
      h.lost(e.peer_id);
    });
    on('peer_rssi', e => h.signal(e.peer_id, e.rssi));
    on('service_request_received', e => {
      if (e.service_id !== SERVICE) return;
      log('asked', e.method, 'sealed', e.encrypted, 'by', e.sender.slice(0, 12));
      h.request(e.sender, e.method, parse(e.body), e.encrypted)
        .then(a =>
          this.services.respondToServiceRequest(
            e.request_id, e.sender, SERVICE, a.ok ? 'ok' : 'error', JSON.stringify(a.body),
          ),
        )
        .catch(err => log('answer failed', String(err)));
    });
    on('service_response_received', e => {
      log('answered', e.status, 'sealed', e.encrypted);
      const done = this.waiting.get(e.request_id);
      this.waiting.delete(e.request_id);
      if (e.status === 'not_found') done?.({ ok: false, body: { code: 'gone' } });
      // A raid's answer decides who owns a creature: never take it in the clear.
      else if (e.status === 'ok' && !e.encrypted) done?.({ ok: false, body: { code: 'unsealed' } });
      else done?.({ ok: e.status === 'ok', body: parse(e.body) });
    });
    on('message_received', e => {
      const body = parse(e.content);
      if (!body || e.encrypted === false) return;
      if (body.k !== 'here') log('got', body.k, 'from', e.sender.slice(0, 12), `hops ${e.hop_count}`);
      h.message(e.sender, body);
    });
    on('message_failed', e => log('send failed', e.reason));
    p.on('secure_session_established' as any, (e: any) => log('session', String(e.peer_id).slice(0, 12)));

    this.watch(p);

    await p.start();
    const me = await p.localAddress();
    if (!me) throw new Error('no address');
    // Only so that raid requests reach us: trainers find each other by `here`.
    await this.services.registerService(SERVICE, '1');
    this.key = toBase64(await p.getIdentityPublicKey());
    log('on the mesh as', me);
    return me;
  }

  /** Every ten seconds, what the SDK has been busy with. Silence is not logged. */
  private watch(p: OfflineProtocol) {
    const seen = new Map<string, number>();
    const count = (k: string) => seen.set(k, (seen.get(k) ?? 0) + 1);
    p.on('all', (e: ProtocolEvent) => {
      const x = e as any;
      count(x.type === 'diagnostic' ? `! ${String(x.message).slice(0, 70)}` : x.type + (x.reason ? `(${String(x.reason).slice(0, 40)})` : ''));
    });
    clearInterval(this.watcher);
    this.watcher = setInterval(async () => {
      if (!seen.size || this.protocol !== p) return;
      const line = [...seen].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, n]) => `${k}:${n}`).join(' | ');
      seen.clear();
      const [retry, acks] = await Promise.all([p.getRetryQueueSize(), p.getPendingAckCount()]).catch(() => [-1, -1]);
      log(`sdk retry ${retry} acks ${acks} |`, line);
    }, 10_000);
  }
  private watcher: ReturnType<typeof setInterval> | undefined;

  private get live(): OfflineProtocol {
    if (!this.protocol) throw new Error('mesh is off');
    return this.protocol;
  }

  async stop() {
    const p = this.protocol;
    this.protocol = null;
    if (!p) return;
    await p.stop();
    await p.destroy();
  }

  async wipe() {
    const p = this.protocol ?? new OfflineProtocol(config);
    this.protocol = null;
    await p.stop().catch(() => {});
    await p.destroy().catch(() => {});
    await p.wipePersistedState(APP_LABEL, PROFILE);
  }

  async request(to: string, method: string, body: unknown, timeoutMs: number): Promise<Answer> {
    const id = await this.services.sendServiceRequest(to, SERVICE, method, JSON.stringify(body));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new NoAnswer(method));
      }, timeoutMs);
      this.waiting.set(id, a => {
        clearTimeout(timer);
        resolve(a);
      });
    });
  }

  async send(to: string, body: unknown, how: Urgency = 'stored') {
    const base = { recipient: to, content: JSON.stringify(body), priority: MessagePriority.High };
    if (how !== 'stored') {
      try {
        await this.live.sendMessage({ ...base, ephemeral: true });
        return;
      } catch (e) {
        // No direct link, or no session yet.
        if (how === 'now') throw e;
      }
    }
    await this.live.sendMessage(base);
  }

  async sign(text: string) {
    return { key: this.key, sig: toBase64(await this.live.signData(ascii(text))) };
  }

  async verify(address: string, text: string, key: string, sig: string) {
    try {
      const k = fromBase64(key);
      if ((await this.live.deriveAddress(k)) !== address) return false;
      return await this.live.verifySignature(k, ascii(text), fromBase64(sig));
    } catch {
      return false;
    }
  }
}
