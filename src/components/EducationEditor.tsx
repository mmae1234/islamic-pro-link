import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UNIVERSITIES } from "@/components/EnhancedFormDropdowns";
import { DEGREE_LEVELS, MAX_SCHOOLS, type Education } from "@/lib/education";

const thisYear = new Date().getFullYear();

/** Edit Profile: list of schools (up to 10). */
const EducationEditor = ({ value, onChange }: { value: Education[]; onChange: (rows: Education[]) => void }) => {
  const set = (i: number, patch: Partial<Education>) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const add = () =>
    onChange([...value, { school: "", degree_level: null, field_of_study: null, grad_year: null, is_current: false }]);

  return (
    <div className="space-y-4">
      <datalist id="edu-schools">
        {UNIVERSITIES.filter((u) => u !== "Other").map((u) => <option key={u} value={u} />)}
      </datalist>
      <div>
        <h3 className="text-lg font-semibold">Education</h3>
        <p className="text-sm text-muted-foreground">
          Add each school or degree. Tick "I'm studying here now" if you're a student.
        </p>
      </div>
      {value.map((r, i) => (
        <div key={i} className="rounded-lg border p-4 space-y-3">
          <div className="flex items-start gap-2">
            <div className="flex-1 min-w-0">
              <Label htmlFor={`edu-school-${i}`}>School</Label>
              <Input
                id={`edu-school-${i}`}
                list="edu-schools"
                maxLength={200}
                value={r.school}
                onChange={(e) => set(i, { school: e.target.value })}
                placeholder="Start typing your school"
                autoComplete="off"
              />
            </div>
            <Button type="button" variant="ghost" size="sm" className="mt-6" aria-label="Remove this school" onClick={() => onChange(value.filter((_, j) => j !== i))}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Degree</Label>
              <Select value={r.degree_level ?? ""} onValueChange={(v) => set(i, { degree_level: v })}>
                <SelectTrigger aria-label="Degree"><SelectValue placeholder="Select degree" /></SelectTrigger>
                <SelectContent>
                  {DEGREE_LEVELS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`edu-field-${i}`}>Field of study</Label>
              <Input id={`edu-field-${i}`} maxLength={150} value={r.field_of_study ?? ""} onChange={(e) => set(i, { field_of_study: e.target.value })} placeholder="e.g. Computer Science" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 items-end">
            <div>
              <Label htmlFor={`edu-year-${i}`}>{r.is_current ? "Expected graduation year" : "Graduation year"}</Label>
              <Input
                id={`edu-year-${i}`}
                type="number"
                inputMode="numeric"
                min={1940}
                max={thisYear + 10}
                value={r.grad_year ?? ""}
                onChange={(e) => set(i, { grad_year: e.target.value ? parseInt(e.target.value, 10) : null })}
                placeholder={String(r.is_current ? thisYear + 1 : thisYear - 4)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm pb-2">
              <Checkbox checked={r.is_current} onCheckedChange={(c) => set(i, { is_current: c === true })} />
              I'm studying here now
            </label>
          </div>
        </div>
      ))}
      {value.length < MAX_SCHOOLS ? (
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="w-4 h-4 mr-2" /> {value.length ? "Add another school" : "Add a school"}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">You've added the maximum of {MAX_SCHOOLS} schools.</p>
      )}
    </div>
  );
};

export default EducationEditor;
