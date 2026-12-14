export type AltLink = { url: string; label: string | null };

export type Item = {
  id: string;
  list_id: string;
  title: string;
  url: string | null;
  image_url: string | null;
  size: string | null;
  price: string | null;
  notes: string | null;
  want: 1 | 2 | 3 | null;
  alt_links: AltLink[];
  created_at: string;
};

export type Claim = { item_id: string; user_id: string; purchased: boolean };

export type ExtraGift = { id: string; user_id: string; title: string; purchased: boolean };

export type ListRow = { id: string; title: string; owner_id: string; items: { count: number }[] };
