import { useEffect, useMemo, useState } from 'react';
import { Eye, ImageIcon, MapPin, Mountain, MoreHorizontal, Plus, Edit } from 'lucide-react';
import { DesaLayout } from '@/components/desa/DesaLayout';
import { DataTable } from '@/components/admin/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { TourismFilters, TourismFilterOptions } from '@/components/desa/TourismFilters';
import { GoogleMapsLocationPicker } from '@/components/GoogleMapsLocationPicker';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { isValidCoordinates, type Coordinates } from '@/lib/googleMaps';

interface TourismRow {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  facilities: string[] | null;
  is_active: boolean;
  view_count: number;
  wa_link: string | null;
  sosmed_link: string | null;
  location_lat: number | null;
  location_lng: number | null;
  google_maps_url: string | null;
}

interface TourismForm {
  name: string;
  description: string;
  image_url: string | null;
  wa_link: string;
  sosmed_link: string;
  facilities: string;
  is_active: boolean;
  location_lat: number | null;
  location_lng: number | null;
  google_maps_url: string;
}

const createDefaultForm = (): TourismForm => ({
  name: '',
  description: '',
  image_url: null,
  wa_link: '',
  sosmed_link: '',
  facilities: '',
  is_active: true,
  location_lat: null,
  location_lng: null,
  google_maps_url: '',
});

const defaultFilters: TourismFilterOptions = {
  status: 'all',
  facility: null,
};

export default function DesaTourismPage() {
  const { user } = useAuth();
  const [villageId, setVillageId] = useState<string | null>(null);
  const [tourism, setTourism] = useState<TourismRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTourism, setEditingTourism] = useState<TourismRow | null>(null);
  const [form, setForm] = useState<TourismForm>(createDefaultForm());
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState<TourismFilterOptions>(defaultFilters);

  const availableFacilities = useMemo(() => {
    const allFacilities = tourism.flatMap((item) => item.facilities || []);
    return [...new Set(allFacilities)].sort();
  }, [tourism]);

  const filteredTourism = useMemo(() => {
    return tourism.filter((item) => {
      if (filters.status === 'active' && !item.is_active) return false;
      if (filters.status === 'inactive' && item.is_active) return false;
      if (filters.facility && !(item.facilities || []).includes(filters.facility)) return false;
      return true;
    });
  }, [tourism, filters]);

  const fetchTourism = async (currentVillageId: string) => {
    const { data, error } = await supabase
      .from('tourism')
      .select('*')
      .eq('village_id', currentVillageId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    setTourism((data || []) as TourismRow[]);
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;

      try {
        setLoading(true);
        const { data: userVillage, error: villageError } = await supabase
          .from('user_villages')
          .select('village_id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (villageError) throw villageError;
        if (!userVillage) return;

        setVillageId(userVillage.village_id);
        await fetchTourism(userVillage.village_id);
      } catch (error) {
        console.error('Error loading tourism:', error);
        toast.error('Gagal memuat data wisata');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  const openCreateDialog = () => {
    setEditingTourism(null);
    setForm(createDefaultForm());
    setDialogOpen(true);
  };

  const openEditDialog = (item: TourismRow) => {
    setEditingTourism(item);
    setForm({
      name: item.name,
      description: item.description || '',
      image_url: item.image_url,
      wa_link: item.wa_link || '',
      sosmed_link: item.sosmed_link || '',
      facilities: item.facilities?.join(', ') || '',
      is_active: item.is_active,
      location_lat: item.location_lat == null ? null : Number(item.location_lat),
      location_lng: item.location_lng == null ? null : Number(item.location_lng),
      google_maps_url: item.google_maps_url || '',
    });
    setDialogOpen(true);
  };

  const selectedCoordinates: Coordinates | null = isValidCoordinates({
    lat: form.location_lat,
    lng: form.location_lng,
  })
    ? { lat: Number(form.location_lat), lng: Number(form.location_lng) }
    : null;

  const handleSave = async () => {
    if (!villageId) {
      toast.error('Desa pengguna tidak ditemukan');
      return;
    }

    if (!form.name.trim()) {
      toast.error('Nama wisata wajib diisi');
      return;
    }

    if (!selectedCoordinates) {
      toast.error('Tentukan lokasi wisata melalui URL Google Maps, GPS, klik peta, atau koordinat manual');
      return;
    }

    setSaving(true);
    try {
      const tourismData = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        image_url: form.image_url,
        wa_link: form.wa_link.trim() || null,
        sosmed_link: form.sosmed_link.trim() || null,
        facilities: form.facilities
          ? form.facilities.split(',').map((facility) => facility.trim()).filter(Boolean)
          : [],
        is_active: form.is_active,
        village_id: villageId,
        location_lat: selectedCoordinates.lat,
        location_lng: selectedCoordinates.lng,
        google_maps_url: form.google_maps_url.trim() || null,
      };

      if (editingTourism) {
        const { error } = await supabase
          .from('tourism')
          .update(tourismData)
          .eq('id', editingTourism.id)
          .eq('village_id', villageId);
        if (error) throw error;
        toast.success('Wisata dan titik lokasinya berhasil diperbarui');
      } else {
        const { error } = await supabase.from('tourism').insert(tourismData);
        if (error) throw error;
        toast.success('Wisata dan titik lokasinya berhasil ditambahkan');
      }

      await fetchTourism(villageId);
      setDialogOpen(false);
    } catch (error) {
      console.error('Error saving tourism:', error);
      toast.error('Gagal menyimpan wisata. Pastikan migrasi kolom Google Maps sudah dijalankan.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string, currentActive: boolean) => {
    if (!villageId) return;

    try {
      const { error } = await supabase
        .from('tourism')
        .update({ is_active: !currentActive })
        .eq('id', id)
        .eq('village_id', villageId);

      if (error) throw error;
      setTourism((items) => items.map((item) => (
        item.id === id ? { ...item, is_active: !currentActive } : item
      )));
      toast.success(currentActive ? 'Wisata dinonaktifkan' : 'Wisata diaktifkan');
    } catch (error) {
      console.error('Error toggling tourism:', error);
      toast.error('Gagal mengubah status');
    }
  };

  const columns = [
    {
      key: 'tourism',
      header: 'Wisata',
      render: (item: TourismRow) => (
        <div className="flex items-center gap-3">
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} className="h-12 w-12 rounded-lg object-cover" />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary">
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
            </div>
          )}
          <div>
            <p className="font-medium">{item.name}</p>
            <p className="line-clamp-1 text-xs text-muted-foreground">{item.description || '-'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Lokasi',
      render: (item: TourismRow) => (
        <div className="flex items-center gap-1.5 text-sm">
          <MapPin className={`h-4 w-4 ${item.location_lat != null && item.location_lng != null ? 'text-emerald-600' : 'text-muted-foreground'}`} />
          <span className={item.location_lat != null && item.location_lng != null ? 'text-emerald-700' : 'text-muted-foreground'}>
            {item.location_lat != null && item.location_lng != null ? 'Titik tersedia' : 'Belum diatur'}
          </span>
        </div>
      ),
    },
    {
      key: 'facilities',
      header: 'Fasilitas',
      render: (item: TourismRow) => (
        <div className="flex flex-wrap gap-1">
          {(item.facilities || []).slice(0, 2).map((facility, index) => (
            <Badge key={index} variant="outline" className="text-xs">{facility}</Badge>
          ))}
          {(item.facilities || []).length > 2 && (
            <Badge variant="outline" className="text-xs">+{item.facilities!.length - 2}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'view_count',
      header: 'Views',
      render: (item: TourismRow) => (
        <div className="flex items-center gap-1 text-muted-foreground">
          <Eye className="h-4 w-4" />
          <span>{item.view_count}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: TourismRow) => (
        item.is_active
          ? <Badge className="bg-primary/10 text-primary">Aktif</Badge>
          : <Badge variant="outline">Nonaktif</Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (item: TourismRow) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openEditDialog(item)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit lokasi & data
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => toggleActive(item.id, item.is_active)}>
              {item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <DesaLayout title="Wisata" subtitle="Kelola destinasi wisata desa">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Mountain className="h-5 w-5 text-primary" />
          <span className="text-sm text-muted-foreground">
            {filteredTourism.length} dari {tourism.length} wisata
          </span>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Tambah Wisata
        </Button>
      </div>

      <div className="mb-4">
        <TourismFilters
          filters={filters}
          onFiltersChange={setFilters}
          availableFacilities={availableFacilities}
        />
      </div>

      <DataTable
        data={filteredTourism}
        columns={columns}
        searchKeys={['name']}
        searchPlaceholder="Cari nama wisata..."
        loading={loading}
        emptyMessage={filters.status !== 'all' || filters.facility ? 'Tidak ada wisata sesuai filter' : 'Belum ada wisata terdaftar'}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTourism ? 'Edit Wisata' : 'Tambah Wisata Baru'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nama Wisata *</Label>
                  <Input
                    value={form.name}
                    onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="Nama destinasi wisata"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Deskripsi</Label>
                  <Textarea
                    value={form.description}
                    onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                    placeholder="Deskripsi wisata"
                    rows={5}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Gambar Wisata</Label>
                <ImageUpload
                  bucket="tourism-images"
                  path={villageId || 'temp'}
                  value={form.image_url}
                  onChange={(url) => setForm((prev) => ({ ...prev, image_url: url }))}
                  aspectRatio="video"
                  maxSizeMB={10}
                  placeholder="Upload gambar wisata"
                />
              </div>
            </div>

            <GoogleMapsLocationPicker
              value={selectedCoordinates}
              googleMapsUrl={form.google_maps_url}
              onChange={(location) => setForm((prev) => ({
                ...prev,
                location_lat: location?.lat ?? null,
                location_lng: location?.lng ?? null,
              }))}
              onGoogleMapsUrlChange={(googleMapsUrl) => setForm((prev) => ({ ...prev, google_maps_url: googleMapsUrl }))}
              disabled={saving}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Link WhatsApp</Label>
                <Input
                  value={form.wa_link}
                  onChange={(event) => setForm((prev) => ({ ...prev, wa_link: event.target.value }))}
                  placeholder="https://wa.me/628xxx"
                />
              </div>
              <div className="space-y-2">
                <Label>Link Social Media</Label>
                <Input
                  value={form.sosmed_link}
                  onChange={(event) => setForm((prev) => ({ ...prev, sosmed_link: event.target.value }))}
                  placeholder="https://instagram.com/xxx"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Fasilitas (pisahkan dengan koma)</Label>
              <Input
                value={form.facilities}
                onChange={(event) => setForm((prev) => ({ ...prev, facilities: event.target.value }))}
                placeholder="Parkir, Toilet, Musholla"
              />
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="is_active"
                checked={form.is_active}
                onCheckedChange={(checked) => setForm((prev) => ({ ...prev, is_active: checked }))}
              />
              <Label htmlFor="is_active">Aktif</Label>
            </div>

            <Button className="w-full" onClick={handleSave} disabled={saving}>
              {saving ? 'Menyimpan koordinat & data...' : 'Simpan wisata'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DesaLayout>
  );
}
