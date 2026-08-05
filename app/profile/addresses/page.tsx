"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../../components/layout/navbar";
import Footer from "../../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../../components/layout/navbar-constants";
import { useCustomerAuth } from "../../../hooks/use-customer-auth";
import { useCustomerAddresses } from "../../../hooks/use-customer-addresses";
import AddressSkeleton from "../../../components/profile/addresses/address-skeleton";
import AddressForm from "../../../components/profile/addresses/address-form";
import AddressCard from "../../../components/profile/addresses/address-card";
import AddressToast from "../../../components/profile/addresses/address-toast";
import AddressFormDialog from "../../../components/profile/addresses/address-form-dialog";
import AddressDeleteDialog from "../../../components/profile/addresses/address-delete-dialog";
import ProfileMenu from "../../../components/profile/ProfileMenu";
import { MAX_ADDRESSES } from "../../../lib/addresses";
import { type CustomerAddress } from "../../../types/address";

export default function SavedAddressesPage() {
  const router = useRouter();
  const { loading, isAuthenticated, openAuthDrawer, user } = useCustomerAuth();
  const redirectOpenedRef = useRef(false);
  const [pendingDeleteAddress, setPendingDeleteAddress] = useState<CustomerAddress | null>(null);
  const {
    addresses,
    loading: addressesLoading,
    saving,
    deletingAddressId,
    formValues,
    formErrors,
    editingAddressId,
    isFormOpen,
    toast,
    canAddMore,
    beginAdd,
    beginEdit,
    closeForm,
    clearToast,
    updateField,
    save,
    remove,
    markDefault,
  } = useCustomerAddresses(user?.uid ?? null);

  useEffect(() => {
    if (loading || isAuthenticated || redirectOpenedRef.current) {
      return;
    }

    redirectOpenedRef.current = true;
    openAuthDrawer({ preferredMethod: "phone", postLoginRedirect: "/profile/addresses" });
    router.replace("/");
  }, [isAuthenticated, loading, openAuthDrawer, router]);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeout = window.setTimeout(() => {
      clearToast();
    }, 3500);

    return () => window.clearTimeout(timeout);
  }, [clearToast, toast]);

  return (
    <>
      <Navbar />
      <section className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8" style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}>
        <div className="mx-auto w-full max-w-5xl py-10">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <h1 className="text-3xl font-bold text-white">Saved Addresses</h1>
            <p className="mt-2 text-sm text-white/70">Manage up to {MAX_ADDRESSES} delivery addresses for faster checkout.</p>

            <div className="mt-6">
              <ProfileMenu />
            </div>

            {loading || !isAuthenticated ? (
              <div className="mt-6">
                <AddressSkeleton />
              </div>
            ) : (
              <>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121212] p-4">
                  <p className="text-sm text-white/75">{addresses.length}/{MAX_ADDRESSES} addresses saved</p>
                  <button
                    type="button"
                    onClick={beginAdd}
                    disabled={!canAddMore || saving}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] disabled:opacity-60"
                  >
                    Add Address
                  </button>
                </div>

                {addressesLoading ? (
                  <div className="mt-4">
                    <AddressSkeleton />
                  </div>
                ) : addresses.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-white/20 bg-[#121212] px-5 py-8 text-center">
                    <p className="text-base font-semibold text-white">No saved addresses yet</p>
                    <p className="mt-2 text-sm text-white/65">Add your first address to speed up delivery checkout.</p>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {addresses.map((address) => (
                      <AddressCard
                        key={address.id}
                        address={address}
                        busy={saving}
                        deleting={deletingAddressId === address.id}
                        onSetDefault={async () => {
                          await markDefault(address.id);
                        }}
                        onEdit={() => beginEdit(address)}
                        onDelete={async () => {
                          setPendingDeleteAddress(address);
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </article>
        </div>
      </section>
      <Footer />

      <AddressFormDialog
        open={isFormOpen}
        title={editingAddressId ? "Edit Address" : "Add Address"}
        onClose={closeForm}
      >
        <AddressForm
          values={formValues}
          errors={formErrors}
          saving={saving}
          isEditing={Boolean(editingAddressId)}
          onChange={updateField}
          onCancel={closeForm}
          onSubmit={save}
        />
      </AddressFormDialog>

      <AddressDeleteDialog
        open={Boolean(pendingDeleteAddress)}
        deleting={Boolean(pendingDeleteAddress && deletingAddressId === pendingDeleteAddress.id)}
        onClose={() => {
          if (!deletingAddressId) {
            setPendingDeleteAddress(null);
          }
        }}
        onConfirm={async () => {
          if (!pendingDeleteAddress) {
            return;
          }

          await remove(pendingDeleteAddress);
          setPendingDeleteAddress(null);
        }}
      />

      {toast ? <AddressToast message={toast.message} kind={toast.kind} onClose={clearToast} /> : null}
    </>
  );
}
