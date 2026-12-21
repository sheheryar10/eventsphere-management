import { useState } from "react";
import { KeyRound, Plus, Save, Trash2, UserCircle } from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ImageUpload } from "../../components/UploadField";
import {
  Avatar,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "../../components/ui";

const categories = [
  "Technology",
  "Healthcare",
  "Food & Agriculture",
  "Education",
  "Energy",
  "Finance",
  "Retail",
  "Manufacturing",
  "Other",
];

const emptyStaff = { name: "", role: "" };

export default function ExhibitorProfile() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: user.name || "",
    phone: user.phone || "",
    companyName: user.company?.name || "",
    category: user.company?.category || "Technology",
    description: user.company?.description || "",
    logoUrl: user.company?.logoUrl || "",
    website: user.company?.website || "",
    products: (user.company?.products || []).join(", "),
    staff: user.company?.staff?.length ? user.company.staff : [emptyStaff],
  });
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
  const [changing, setChanging] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put("/auth/profile", {
        name: form.name,
        phone: form.phone,
        company: {
          name: form.companyName,
          category: form.category,
          description: form.description,
          logoUrl: form.logoUrl,
          website: form.website,
          products: form.products.split(",").map((p) => p.trim()).filter(Boolean),
          staff: form.staff.filter((s) => s.name || s.role),
        },
      });
      updateUser(data.user);
      toast("Profile updated successfully");
    } catch (err) {
      toast(getErrorMessage(err, "Could not update profile"), "error");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (password.next !== password.confirm) {
      toast("New passwords do not match", "error");
      return;
    }
    setChanging(true);
    try {
      await api.put("/auth/password", {
        currentPassword: password.current,
        newPassword: password.next,
      });
      toast("Password changed successfully");
      setPassword({ current: "", next: "", confirm: "" });
    } catch (err) {
      toast(getErrorMessage(err, "Could not change password"), "error");
    } finally {
      setChanging(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Company profile"
        subtitle="This information is shown to attendees in the exhibitor directory."
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <form onSubmit={saveProfile} className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={form.companyName || user.name} size="xl" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Company details</h2>
                <p className="text-xs text-slate-500">
                  Upload your logo below — without one, a generated avatar is used.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Contact person" required value={form.name} onChange={set("name")} />
              <Input label="Phone" value={form.phone} onChange={set("phone")} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Company name"
                required
                value={form.companyName}
                onChange={set("companyName")}
              />
              <Select label="Category" value={form.category} onChange={set("category")}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>

            <Textarea
              label="Company description"
              rows={4}
              placeholder="Tell attendees what your company does and why they should visit your booth."
              value={form.description}
              onChange={set("description")}
            />

            <Input
              label="Products / services (comma separated)"
              placeholder="e.g. Asset tracking tags, LoRa gateways, Cold-chain sensors"
              value={form.products}
              onChange={set("products")}
            />

            <div className="grid items-start gap-5 sm:grid-cols-[auto_1fr]">
              <ImageUpload
                label="Company logo (optional)"
                value={form.logoUrl}
                onChange={(url) => setForm((f) => ({ ...f, logoUrl: url }))}
                compact
                previewClass="aspect-square w-36"
                rounded="rounded-2xl"
                hint="Square JPG, PNG, WEBP or GIF · up to 3 MB"
              />
              <Input
                label="Website"
                placeholder="https://yourcompany.com"
                value={form.website}
                onChange={set("website")}
                hint="Shown on your public exhibitor profile."
              />
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Company staff</p>
              <div className="space-y-2">
                {form.staff.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      placeholder="Name"
                      value={s.name}
                      onChange={(e) => {
                        const staff = [...form.staff];
                        staff[i] = { ...staff[i], name: e.target.value };
                        setForm({ ...form, staff });
                      }}
                    />
                    <Input
                      placeholder="Role"
                      value={s.role}
                      onChange={(e) => {
                        const staff = [...form.staff];
                        staff[i] = { ...staff[i], role: e.target.value };
                        setForm({ ...form, staff });
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          staff: form.staff.filter((_, idx) => idx !== i),
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => setForm({ ...form, staff: [...form.staff, emptyStaff] })}
              >
                <Plus size={14} /> Add staff member
              </Button>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="submit" loading={saving}>
                <Save size={15} /> Save profile
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <UserCircle size={17} className="text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900">Account</h3>
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Email</dt>
                <dd className="truncate font-medium text-slate-800">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-medium capitalize text-slate-800">{user.role}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Email status</dt>
                <dd>
                  {user.isVerified ? (
                    <span className="font-medium text-emerald-600">Verified</span>
                  ) : (
                    <span className="font-medium text-amber-600">Unverified</span>
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <KeyRound size={17} className="text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900">Change password</h3>
            </div>
            <form onSubmit={changePassword} className="mt-3 space-y-3">
              <Input
                label="Current password"
                type="password"
                required
                value={password.current}
                onChange={(e) => setPassword({ ...password, current: e.target.value })}
              />
              <Input
                label="New password"
                type="password"
                required
                value={password.next}
                onChange={(e) => setPassword({ ...password, next: e.target.value })}
              />
              <Input
                label="Confirm new password"
                type="password"
                required
                value={password.confirm}
                onChange={(e) => setPassword({ ...password, confirm: e.target.value })}
              />
              <Button type="submit" variant="outline" className="w-full" loading={changing}>
                Update password
              </Button>
            </form>
          </Card>

          <Card className="bg-indigo-50/60 p-5">
            <h3 className="text-sm font-semibold text-indigo-900">Profile tips</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-indigo-800">
              <li>• Add a clear description of your products and services.</li>
              <li>• List at least three products to appear in search results.</li>
              <li>• Keep staff roles up to date for your booth team.</li>
              <li>• Attendees can message you directly from your profile.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
