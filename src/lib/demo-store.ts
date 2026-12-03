import {
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  Participant,
} from "./types";

interface DemoStoreState {
  participants: Participant[];
  settings: CertificateSettings;
}

const INITIAL_PARTICIPANTS: Participant[] = [
  {
    id: "demo-1",
    full_name: "Adebayo Oluwaseun",
    email: "demo@babcock.edu.ng",
    bib_number: "BUSA-001",
    download_count: 2,
    last_downloaded_at: "2026-11-30T10:15:00.000Z",
    created_at: "2026-11-29T08:00:00.000Z",
  },
  {
    id: "demo-2",
    full_name: "Chidinma Grace Okafor",
    email: "chidinma@babcock.edu.ng",
    bib_number: "BUSA-002",
    download_count: 1,
    last_downloaded_at: "2026-11-30T11:30:00.000Z",
    created_at: "2026-11-29T08:05:00.000Z",
  },
  {
    id: "demo-3",
    full_name: "Toluwanimi Adeyemi-Babalola",
    email: "toluwanimi@babcock.edu.ng",
    bib_number: "BUSA-003",
    download_count: 0,
    last_downloaded_at: null,
    created_at: "2026-11-29T08:10:00.000Z",
  },
  {
    id: "demo-4",
    full_name: "Samuel Ogunleye",
    email: "samuel@babcock.edu.ng",
    bib_number: "BUSA-004",
    download_count: 0,
    last_downloaded_at: null,
    created_at: "2026-11-29T08:15:00.000Z",
  },
];

const globalForDemo = globalThis as unknown as {
  __busaDemoStore?: DemoStoreState;
};

export function getDemoStore(): DemoStoreState {
  if (!globalForDemo.__busaDemoStore) {
    globalForDemo.__busaDemoStore = {
      participants: INITIAL_PARTICIPANTS.map((p) => ({ ...p })),
      settings: { ...DEFAULT_CERTIFICATE_SETTINGS },
    };
  }
  return globalForDemo.__busaDemoStore;
}
