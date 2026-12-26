import { useCallback, useEffect, useRef, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import * as Y from 'yjs';
import { IndexeddbPersistence } from 'y-indexeddb';
import { WebrtcProvider } from 'y-webrtc';
import { DRAFT_TEMPLATES } from '../data/templates';
import { getConfiguredSignalingUrls, isLocalOrLanHost } from '../engine/apiConfig';
import type { DraftNodeData, PeerPresence, UserProfile } from '../types/draft';

export const PEER_COLORS = [
  '#0d99ff',
  '#1bc47d',
  '#f24822',
  '#ffae00',
  '#9747ff',
  '#00b5ad',
];
const PEER_NAMES = ['Ada', 'Turing', 'Grace', 'Linus', 'Euler', 'Hypatia', 'Gauss', 'Lovelace'];
const PROFILE_STORAGE_KEY = 'draft-ide-profile';

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function loadInitialProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed.name && parsed.color) {
        return { name: parsed.name.slice(0, 24), color: parsed.color };
      }
    }
  } catch {
    // Ignore storage issues
  }
  const fallback: UserProfile = {
    name: `${pickRandom(PEER_NAMES)}-${Math.floor(10 + Math.random() * 89)}`,
    color: pickRandom(PEER_COLORS),
  };
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(fallback));
  } catch {
    // Ignore storage issues
  }
  return fallback;
}

export function getOrCreateRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  let room = params.get('room');
  if (!room) {
    room = `cosmo-${Math.random().toString(36).slice(2, 7)}`;
    try {
      sessionStorage.setItem(`draft-created-${room}`, '1');
    } catch {
      // Ignore storage issues
    }
    params.set('room', room);
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', nextUrl);
  }
  return room;
}

function getSignalingUrls(): string[] {
  const configured = getConfiguredSignalingUrls();
  const urls: string[] = [];
  if (isLocalOrLanHost()) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    urls.push(`${protocol}//${window.location.host}/yjs-signaling`);
  }
  urls.push(...configured);
  urls.push('wss://y-webrtc-eu.fly.dev');
  return Array.from(new Set(urls));
}

export function useYjsSync(roomId: string) {
  const [nodes, setNodes] = useState<Node<DraftNodeData>[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [peers, setPeers] = useState<PeerPresence[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [localSynced, setLocalSynced] = useState<boolean>(false);
  const [signalingConnected, setSignalingConnected] = useState<boolean>(false);
  const [myProfile, setMyProfile] = useState<UserProfile>(() => loadInitialProfile());

  const docRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebrtcProvider | null>(null);
  const nodesMapRef = useRef<Y.Map<Node<DraftNodeData>> | null>(null);
  const edgesMapRef = useRef<Y.Map<Edge> | null>(null);
  const profileRef = useRef<UserProfile>(myProfile);

  useEffect(() => {
    profileRef.current = myProfile;
  }, [myProfile]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    setLocalSynced(false);
    setSignalingConnected(false);
    setNodes([]);
    setEdges([]);
    setPeers([]);

    const doc = new Y.Doc();
    docRef.current = doc;

    const nodesMap = doc.getMap<Node<DraftNodeData>>('nodes');
    const edgesMap = doc.getMap<Edge>('edges');
    nodesMapRef.current = nodesMap;
    edgesMapRef.current = edgesMap;

    const storageKey = `draft-v4-${roomId}`;
    const idb = new IndexeddbPersistence(storageKey, doc);
    const webrtc = new WebrtcProvider(storageKey, doc, {
      signaling: getSignalingUrls(),
    });
    providerRef.current = webrtc;

    const updateSignalingState = () => {
      const conns = (webrtc as unknown as { signalingConns?: Array<{ connected?: boolean }> })
        .signalingConns;
      if (Array.isArray(conns)) {
        setSignalingConnected(conns.some((c) => Boolean(c.connected)));
      }
    };

    const sigTimer = window.setInterval(updateSignalingState, 1200);
    const conns = (
      webrtc as unknown as {
        signalingConns?: Array<{
          connected?: boolean;
          on?: (evt: string, fn: () => void) => void;
          off?: (evt: string, fn: () => void) => void;
        }>;
      }
    ).signalingConns;

    conns?.forEach((c) => {
      c.on?.('connect', updateSignalingState);
      c.on?.('disconnect', updateSignalingState);
    });
    updateSignalingState();

    webrtc.awareness.setLocalStateField('user', {
      name: profileRef.current.name,
      color: profileRef.current.color,
      cursor: null,
    });

    const syncFromYjs = () => {
      setNodes(Array.from(nodesMap.values()));
      setEdges(Array.from(edgesMap.values()));
    };

    nodesMap.observe(syncFromYjs);
    edgesMap.observe(syncFromYjs);

    const seedStarter = () => {
      if (nodesMap.size > 0) return;
      const starter = DRAFT_TEMPLATES[0];
      doc.transact(() => {
        for (const n of starter.nodes) {
          nodesMap.set(n.id, n as Node<DraftNodeData>);
        }
        for (const e of starter.edges) {
          edgesMap.set(e.id, e);
        }
      });
    };

    let seedFallbackTimer: number | null = null;
    idb.on('synced', () => {
      setLocalSynced(true);
      if (nodesMap.size > 0) {
        syncFromYjs();
        return;
      }

      let isFreshCreator = false;
      try {
        isFreshCreator = sessionStorage.getItem(`draft-created-${roomId}`) === '1';
      } catch {
        isFreshCreator = false;
      }

      if (isFreshCreator) {
        seedStarter();
      } else {
        // Wait briefly for WebRTC/BroadcastChannel peers before seeding a joined room
        seedFallbackTimer = window.setTimeout(() => {
          if (nodesMap.size === 0) {
            seedStarter();
          }
        }, 900);
      }
    });

    const updatePeers = () => {
      const states = webrtc.awareness.getStates();
      const list: PeerPresence[] = [];
      states.forEach((state, clientId) => {
        if (clientId === doc.clientID) return;
        const user = state?.user as
          | { name?: string; color?: string; cursor?: { x: number; y: number } | null }
          | undefined;
        if (user?.name) {
          list.push({
            clientId,
            name: user.name,
            color: user.color ?? '#0d99ff',
            cursor: user.cursor ?? null,
          });
        }
      });
      setPeers(list);
    };

    webrtc.awareness.on('change', updatePeers);
    updatePeers();

    return () => {
      if (seedFallbackTimer !== null) {
        window.clearTimeout(seedFallbackTimer);
      }
      window.clearInterval(sigTimer);
      conns?.forEach((c) => {
        c.off?.('connect', updateSignalingState);
        c.off?.('disconnect', updateSignalingState);
      });
      nodesMap.unobserve(syncFromYjs);
      edgesMap.unobserve(syncFromYjs);
      webrtc.awareness.off('change', updatePeers);
      webrtc.destroy();
      void idb.destroy();
      doc.destroy();
    };
  }, [roomId]);

  const setYNodes = useCallback(
    (updater: (prev: Node<DraftNodeData>[]) => Node<DraftNodeData>[]) => {
      const doc = docRef.current;
      const nodesMap = nodesMapRef.current;
      if (!doc || !nodesMap) return;

      const current = Array.from(nodesMap.values());
      const next = updater(current);
      const nextIds = new Set(next.map((n) => n.id));

      doc.transact(() => {
        for (const existingId of Array.from(nodesMap.keys())) {
          if (!nextIds.has(existingId)) {
            nodesMap.delete(existingId);
          }
        }
        for (const node of next) {
          nodesMap.set(node.id, node);
        }
      });
    },
    []
  );

  const setYEdges = useCallback((updater: (prev: Edge[]) => Edge[]) => {
    const doc = docRef.current;
    const edgesMap = edgesMapRef.current;
    if (!doc || !edgesMap) return;

    const current = Array.from(edgesMap.values());
    const next = updater(current);
    const nextIds = new Set(next.map((e) => e.id));

    doc.transact(() => {
      for (const existingId of Array.from(edgesMap.keys())) {
        if (!nextIds.has(existingId)) {
          edgesMap.delete(existingId);
        }
      }
      for (const edge of next) {
        edgesMap.set(edge.id, edge);
      }
    });
  }, []);

  const replaceWorkspace = useCallback((nextNodes: Node<DraftNodeData>[], nextEdges: Edge[]) => {
    const doc = docRef.current;
    const nodesMap = nodesMapRef.current;
    const edgesMap = edgesMapRef.current;
    if (!doc || !nodesMap || !edgesMap) return;

    doc.transact(() => {
      for (const k of Array.from(nodesMap.keys())) nodesMap.delete(k);
      for (const k of Array.from(edgesMap.keys())) edgesMap.delete(k);
      for (const n of nextNodes) nodesMap.set(n.id, n);
      for (const e of nextEdges) edgesMap.set(e.id, e);
    });
  }, []);

  const loadTemplate = useCallback(
    (templateId: string) => {
      const template = DRAFT_TEMPLATES.find((t) => t.id === templateId);
      if (!template) return;
      replaceWorkspace(
        template.nodes as Node<DraftNodeData>[],
        template.edges.map((e) => ({ ...e }))
      );
    },
    [replaceWorkspace]
  );

  const updateMyProfile = useCallback((next: UserProfile) => {
    const cleaned: UserProfile = {
      name: next.name.trim().slice(0, 24) || 'Student',
      color: next.color || '#0d99ff',
    };
    setMyProfile(cleaned);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // Ignore storage issues
    }
    const webrtc = providerRef.current;
    if (webrtc) {
      const current = webrtc.awareness.getLocalState()?.user ?? {};
      webrtc.awareness.setLocalStateField('user', {
        ...current,
        name: cleaned.name,
        color: cleaned.color,
      });
    }
  }, []);

  const broadcastCursor = useCallback((cursor: { x: number; y: number } | null) => {
    const webrtc = providerRef.current;
    if (!webrtc) return;
    const current = webrtc.awareness.getLocalState()?.user ?? {};
    webrtc.awareness.setLocalStateField('user', { ...current, cursor });
  }, []);

  return {
    nodes,
    edges,
    peers,
    isOnline,
    localSynced,
    signalingConnected,
    myProfile,
    setYNodes,
    setYEdges,
    replaceWorkspace,
    loadTemplate,
    updateMyProfile,
    broadcastCursor,
  };
}
