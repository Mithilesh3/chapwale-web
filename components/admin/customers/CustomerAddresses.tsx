import { type CustomerAddressRecord } from "../../../lib/admin/customers";

type CustomerAddressesProps = {
  addresses: CustomerAddressRecord[];
};

export default function CustomerAddresses({ addresses }: CustomerAddressesProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/50">Saved Addresses</p>
          <h3 className="mt-1 text-lg font-semibold text-white">Addresses</h3>
        </div>
        <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/70">
          {addresses.length} saved
        </span>
      </div>

      {addresses.length === 0 ? (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-5 text-sm text-white/65">
          No addresses added by this customer.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3">
          {addresses.map((address) => (
            <article key={address.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-white">{address.label}</p>
                {address.isDefault ? (
                  <span className="rounded-full border border-emerald-300/45 bg-emerald-300/15 px-2.5 py-1 text-xs font-semibold text-emerald-100">
                    Default
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm text-white/75">{address.fullAddress || "Address line missing"}</p>
              {address.landmark ? <p className="mt-1 text-xs text-white/55">Landmark: {address.landmark}</p> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
