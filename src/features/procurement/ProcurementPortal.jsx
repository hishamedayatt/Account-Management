'use client';

import { useEffect, useRef, useState } from 'react';
import { downloadCsv } from '@/lib/download';
import { derivePO, deriveShip, todayUTC, toISODate } from './model';
import { exportOrders, importOrders } from './orderCsv';
import { useProcurementData } from './useProcurementData';
import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useCurrentUser } from '@/lib/auth/useCurrentUser';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';
import { BrandLoading } from '@/components/BrandLoading';
import { useToast } from '@/components/Toast';
import { ProcLangCtx } from './i18n';
import { Dialog } from './components/Controls';
import { filterOrders, OrderTable, PurchaseOrderForm } from './components/Orders';
import { Payments } from './components/Payments';
import { ProjectOverview, ProjectTiles } from './components/ProjectOverview';
import { ShipmentForm, Shipments } from './components/Shipments';
import { ExchangeRates, FollowUps, ProjectForm, HelpDialog, InstallDialog } from './components/PortalTools';
import { DetailBar, HomeMessages, PortalFooter, PortalHeader, projectTabs } from './components/PortalLayout';
import { WeeklyReport } from './components/WeeklyReport';

const allProjects = '__all__';
const defaultFilters = { search: '', supplier: '', statuses: [] };

function upsert(list, record) {
  return list.some(({ id }) => id === record.id)
    ? list.map((item) => item.id === record.id ? { ...item, ...record } : item)
    : [...list, record];
}

function currentTab() {
  const hash = window.location.hash.slice(1);
  return projectTabs.some(([id]) => id === hash) ? hash : 'home';
}

export default function ProcurementPortal() {
  const canWrite = useDashboardWriteAccess();
  const authUser = useCurrentUser();
  const isProjectRestricted = Boolean(
    authUser && authUser.role !== 'superuser' && Array.isArray(authUser.procurementProjectIds) && authUser.procurementProjectIds.length > 0,
  );
  const { lang, dir, toggleLang } = usePortalLanguage();
  const toast = useToast();
  const denyChange = () => {
    toast.info(
      lang === 'ar'
        ? 'صلاحية عرض فقط — تتيح هذه اللوحة عرض السجلات والتقارير وتصديرها فقط.'
        : 'Read-Only Access — You can view records and export reports. Changes are disabled.',
    );
  };
  const { data, ready, changeData, storageError } = useProcurementData(canWrite, denyChange);
  const [projectId, setProjectId] = useState(allProjects);
  const [tab, setTab] = useState('home');
  const [filters, setFilters] = useState(defaultFilters);
  const [dialog, setDialog] = useState(null);
  const [reportProjectId, setReportProjectId] = useState(null);
  const [zoom, setZoom] = useState(100);
  const [installEvent, setInstallEvent] = useState(null);
  const [hideInstall, setHideInstall] = useState(false);
  const importInput = useRef(null);
  const recordSavePending = useRef(false);
  const { orders, projects, shipments, rates } = data;
  const project = projects.find(({ id }) => id === projectId);
  const projectOrders = project ? orders.filter((order) => order.projectId === projectId) : orders;
  const projectShipments = project ? shipments.filter((shipment) => shipment.projectId === projectId) : shipments;
  const visibleOrders = filterOrders(projectOrders, filters);
  const followUps = projectOrders.filter((order) => derivePO(order).followupDue);
  const supplierGroups = new Map(followUps.map((order) => [
    `${order.supplierName || ''}|${order.supplierEmail || ''}`.trim().toLowerCase(), order,
  ]));
  const isHome = tab === 'home';

  useEffect(() => {
    const update = () => setTab(currentTab());
    const captureInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    update();
    if (new URLSearchParams(window.location.search).get('report') === 'weekly') setDialog({ type: 'report' });
    try {
      setHideInstall(localStorage.getItem('instCtaHidden') === '1' || matchMedia('(display-mode: standalone)').matches);
      const savedZoom = Number(localStorage.getItem('portalZoom'));
      if (savedZoom >= 0.7 && savedZoom <= 1.5) setZoom(Math.round(savedZoom * 100));
    } catch {}
    window.addEventListener('hashchange', update);
    window.addEventListener('beforeinstallprompt', captureInstall);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('beforeinstallprompt', captureInstall);
    };
  }, []);

  useEffect(() => {
    if (storageError) toast.error(storageError);
  }, [storageError, toast]);

  function notify(message, undo, tone = 'info') {
    toast.show({
      message,
      tone,
      action: undo ? { label: 'Undo · تراجع', onClick: undo } : null,
    });
  }

  function go(next) {
    if (currentTab() !== next) history.replaceState(history.state, '', `#${next}`);
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  function selectProject(id, next = 'overview') {
    setProjectId(id);
    setFilters(defaultFilters);
    go(next);
  }

  function close() {
    if (dialog?.type === 'report') {
      const url = new URL(window.location.href);
      if (url.searchParams.get('report') === 'weekly') {
        url.searchParams.delete('report');
        history.replaceState(history.state, '', url);
      }
    }
    setDialog(null);
  }
  function show(type, extra = {}) {
    if (!canWrite && ['project', 'order', 'shipment', 'rates', 'remove'].includes(type)) {
      denyChange();
      return;
    }
    if (isProjectRestricted && type === 'rates') {
      toast.info(
        lang === 'ar'
          ? 'تعديل أسعار الصرف متاح فقط للمستخدمين غير المقيّدين بمشاريع محددة.'
          : 'Global exchange rates can only be changed by users with access to all projects.',
      );
      return;
    }
    setDialog({ type, ...extra });
  }

  function changeZoom(delta) {
    const next = Math.min(150, Math.max(70, zoom + delta));
    setZoom(next);
    try { localStorage.setItem('portalZoom', String(next / 100)); } catch {}
  }

  function dismissInstall() {
    setHideInstall(true);
    try { localStorage.setItem('instCtaHidden', '1'); } catch {}
  }

  async function saveRecord(collection, record, success, afterSave) {
    if (recordSavePending.current) return;
    recordSavePending.current = true;
    try {
      const updatedAt = new Date().toISOString();
      const complete = { createdAt: updatedAt, ...record, id: record.id || crypto.randomUUID(), updatedAt };
      if (await changeData((current) => {
        const next = { ...current, [collection]: upsert(current[collection], complete) };
        if (collection === 'orders') {
          next.shipments = current.shipments.map((s) => s.poId === complete.id
            ? { ...s, poNumber: complete.poNumber, projectId: complete.projectId, updatedAt }
            : s);
        } else if (collection === 'shipments' && complete.poId && complete.siteStatus === 'Delivered') {
          next.orders = current.orders.map((o) => o.id === complete.poId
            ? { ...o, manualStatus: 'Delivered', actualDelivery: complete.actualArrival || o.actualDelivery, updatedAt }
            : o);
        }
        return next;
      })) {
        close();
        notify(success);
        afterSave?.(complete);
      }
    } finally {
      recordSavePending.current = false;
    }
  }

  function updateOrders(update) {
    return changeData((current) => ({ ...current, orders: update(current.orders) }));
  }

  function patchOrder(id, update) {
    const changedAt = new Date().toISOString();
    return changeData((current) => {
      let updatedOrder = null;
      const orders = current.orders.map((item) => {
        if (item.id !== id) return item;
        updatedOrder = { ...item, ...(typeof update === 'function' ? update(item) : update), updatedAt: changedAt };
        return updatedOrder;
      });
      const shipments = updatedOrder
        ? current.shipments.map((s) => s.poId === id
            ? { ...s, poNumber: updatedOrder.poNumber, projectId: updatedOrder.projectId, updatedAt: changedAt }
            : s)
        : current.shipments;
      return { ...current, orders, shipments };
    });
  }

  function patchShipment(id, update) {
    const changedAt = new Date().toISOString();
    return changeData((current) => {
      let updatedShipment = null;
      const shipments = current.shipments.map((item) => {
        if (item.id !== id) return item;
        updatedShipment = { ...item, ...(typeof update === 'function' ? update(item) : update), updatedAt: changedAt };
        return updatedShipment;
      });
      const orders = updatedShipment?.poId && updatedShipment.siteStatus === 'Delivered'
        ? current.orders.map((o) => o.id === updatedShipment.poId
            ? { ...o, manualStatus: 'Delivered', actualDelivery: updatedShipment.actualArrival || o.actualDelivery, updatedAt: changedAt }
            : o)
        : current.orders;
      return { ...current, shipments, orders };
    });
  }

  async function uploadOrders(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const imported = importOrders(await file.text(), projects, project?.id || projects[0]?.id);
      if (!imported.length) return notify('CSV has no purchase orders to import.');
      if (await updateOrders((list) => [...list, ...imported.map((record) => ({ ...record, id: crypto.randomUUID() }))])) {
        notify(`Imported ${imported.length} purchase orders.`);
        go('orders');
      }
    } catch (error) {
      notify(error.message, null, 'error');
    }
  }

  async function removeRecord() {
    const { collection, record } = dialog;
    if (await changeData((current) => ({ ...current, [collection]: current[collection].filter(({ id }) => id !== record.id) }))) {
      close();
      notify(collection === 'orders' ? 'Purchase order deleted · تم حذف أمر الشراء' : 'Shipment deleted · تم حذف الشحنة', async () => {
        if (await changeData((current) => current[collection].some(({ id }) => id === record.id)
          ? current : { ...current, [collection]: [...current[collection], record] })) notify('Restored · تمت الاستعادة');
      });
    }
  }

  async function recordFollowUp(ids) {
    if (await updateOrders((list) => list.map((order) => ids.includes(order.id) ? { ...order, lastFollowupDate: toISODate(todayUTC()) } : order))) {
      notify('Marked as sent — Last Follow-up Date updated');
      if (dialog.order) close();
    }
  }

  if (!ready) return storageError ? (
    <main className="p-8 text-center" lang={lang} dir={dir} role="alert">
      {lang === 'ar' ? 'تعذّر تحميل بيانات المشتريات. أعد تحميل الصفحة للمحاولة مجدداً.' : 'Procurement data is unavailable. Reload the page to try again.'}
    </main>
  ) : <BrandLoading screen="procurement" />;

  return (
    <ProcLangCtx.Provider value={lang}>
    <div
      className={`procurement-route ${isHome ? 'home' : `detail sec-${tab}`}${project ? ' one-proj' : ''}${tab === 'shipments' ? ' view-ship' : ''}`}
      data-readonly={!canWrite ? 'true' : undefined}
      lang={lang}
      dir={dir}
      style={{ zoom: zoom / 100 }}
    >
      <div className="min-h-screen" id="appRoot">
        <PortalHeader canWrite={canWrite} canEditRates={canWrite && !isProjectRestricted} ready={ready} supplierCount={supplierGroups.size} zoom={zoom} changeZoom={changeZoom} show={show}
          toggleLang={toggleLang}
          exportCsv={() => downloadCsv(`po-tracker-${project?.id || 'all-projects'}-${toISODate(todayUTC())}.csv`, exportOrders(visibleOrders, projects, rates))}
          importCsv={() => canWrite ? importInput.current.click() : denyChange()} />
        <input ref={importInput} type="file" accept=".csv,text/csv" aria-label={lang === 'ar' ? 'استيراد أوامر الشراء من ملف CSV' : 'Import purchase orders from CSV'} onChange={uploadOrders} hidden />
        <main className="mx-auto max-w-[1400px] px-5 py-6">
          {isHome ? <>
            <HomeMessages projects={projects} followUps={followUps} supplierGroups={supplierGroups} hideInstall={hideInstall} dismissInstall={dismissInstall} show={show} />
            <ProjectTiles projects={projects} orders={orders} shipments={shipments} rates={rates} openProject={selectProject} addProject={isProjectRestricted ? undefined : () => show('project')} />
          </> : <>
            <DetailBar project={project} projects={projects} tab={tab} orderCount={projectOrders.length}
              overdue={projectOrders.filter((order) => derivePO(order).statusCategory === 'Overdue').length}
              openShipments={projectShipments.filter((shipment) => !deriveShip(shipment).arrived).length} go={go} chooseProject={selectProject}
              editProject={canWrite && !isProjectRestricted && project ? () => show('project', { record: project }) : undefined} />
            {tab === 'shipments' ? <div id="shipPage"><Shipments shipments={projectShipments} projects={projects} project={project} canWrite={canWrite} add={() => show('shipment')}
              update={patchShipment} remove={(record) => show('remove', { record, collection: 'shipments' })} /></div> :
              <div id="poPage">
                {tab === 'overview' && <ProjectOverview projects={projects} project={project} orders={projectOrders} rates={rates} supplier={filters.supplier} openProject={selectProject} />}
                {tab === 'orders' && <OrderTable scope={projectOrders} rows={visibleOrders} rates={rates} filters={filters} setFilters={setFilters} projects={projects} project={project} shipments={projectShipments} canWrite={canWrite}
                  add={() => show(projects.length ? 'order' : 'project')} viewShipments={() => go('shipments')}
                  remove={(record) => show('remove', { record, collection: 'orders' })}
                  makeShipment={(order) => show('shipment', { order })} update={patchOrder} followUp={(order) => show('follow-ups', { order })} />}
                {tab === 'payments' && <Payments orders={projectOrders} projects={projects} project={project} supplierFilter={filters.supplier} rates={rates} updateOrders={updateOrders} />}
              </div>}
          </>}
          <PortalFooter count={projects.length} />
        </main>
      </div>
      {dialog?.type === 'project' && <ProjectForm project={dialog.record} close={close} save={(record) => saveRecord('projects', record, dialog.record ? 'Project saved.' : 'Project created', (saved) => setProjectId(saved.id))} />}
      {dialog?.type === 'order' && <PurchaseOrderForm projects={projects} defaultProject={projectId} close={close} save={(record) => saveRecord('orders', record, 'Purchase order added')} />}
      {dialog?.type === 'shipment' && <ShipmentForm order={dialog.order} orders={projectOrders} close={close} save={(record) => saveRecord('shipments', record, 'تم التحويل لتقرير الشحنات · Added to shipments')} />}
      {dialog?.type === 'rates' && <ExchangeRates rates={rates} close={close} save={async (nextRates) => {
        if (await changeData((current) => ({ ...current, rates: nextRates }))) { close(); notify('Exchange rates saved.'); }
      }} />}
      {dialog?.type === 'follow-ups' && <FollowUps order={dialog.order} orders={followUps} projects={projects} close={close} recordContact={recordFollowUp} notify={notify}
        saveEmail={async (ids, email) => {
          if (await updateOrders((list) => list.map((order) => ids.includes(order.id) ? { ...order, supplierEmail: email } : order))) notify(`Email saved to ${ids.length} PO${ids.length === 1 ? '' : 's'}`);
        }} />}
      {dialog?.type === 'report' && <WeeklyReport projects={projects} orders={orders} rates={rates} projectId={reportProjectId || project?.id}
        chooseProject={setReportProjectId} close={close}
        saveProjectDetails={(id, patch) => changeData((current) => ({ ...current, projects: current.projects.map((item) => item.id === id ? { ...item, ...patch } : item) }))}
        recordReport={(id) => changeData((current) => ({
          ...current, projects: current.projects.map((item) => item.id === id ? { ...item, lastReportSent: toISODate(todayUTC()) } : item),
        }))} />}
      {dialog?.type === 'remove' && <Dialog title="Delete record · حذف السجل" close={close}>
        <p className="mb-4">Delete {dialog.record.shipmentNo || dialog.record.poNumber}?</p>
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={close}>Cancel · إلغاء</button><button type="button" className="btn btn-accent" onClick={removeRecord}>Delete · حذف</button></div>
      </Dialog>}
      {dialog?.type === 'help' && <HelpDialog close={close} />}
      {dialog?.type === 'install' && <InstallDialog close={close} installEvent={installEvent} onInstall={async () => {
        await installEvent.prompt();
        setInstallEvent(null);
        close();
      }} notify={notify} />}
    </div>
    </ProcLangCtx.Provider>
  );
}
