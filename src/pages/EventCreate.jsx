import EventPlanning from '../components/EventPlanning.jsx'
import {useLanguage} from '../lib/language.js'
import {SeatEditor} from '../components/SeatMap.jsx'
import TierPlan,{checkPlan} from '../components/TierPlan.jsx'
import OrganizerCapacity from '../components/OrganizerCapacity.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import OrganizerShell from '../components/OrganizerShell.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { createEvent, generateEventSlug, getEvent, updateEvent } from '../lib/api.js'
import { supabase } from '../lib/supabaseClient.js'
import { CATEGORIES, dateKey } from '../lib/discovery.js'

// Mirrors the event-covers bucket's own restrictions (see Storage settings)
// so a rejected file gets a clear message here instead of a raw upload error.
const MAX_COVER_BYTES = 5 * 1024 * 1024
const COVER_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const ALLOWED_COVER_TYPES = Object.keys(COVER_EXTENSIONS)

function Field({ issue, label, name, placeholder, value, onChange, defaultValue }) {
  return (
    <div><label className="block">
      <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">{label}</span>
      <input
        aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? 'event-field-error' : undefined}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        defaultValue={onChange ? undefined : defaultValue}
        className="w-full border border-border-2 bg-white rounded-[10px] px-4 py-[13px] text-sm text-ink-2 placeholder:text-muted outline-none focus:border-teal"
      />
    </label>
      {issue && <span id="event-field-error" role="alert" className="block mt-2 text-sm text-danger">{issue}</span>}
    </div>
  )
}

function Select({ label, name, options, value, onChange, defaultValue }) {
  return (
    <label className="block">
      <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">{label}</span>
      <select
        name={name}
        value={value}
        onChange={onChange}
        defaultValue={onChange ? undefined : defaultValue}
        className="w-full border border-border-2 bg-white rounded-[10px] px-4 py-[13px] text-sm text-ink-2 outline-none focus:border-teal appearance-none"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  )
}

// Accepts дд.мм.гггг and returns an ISO yyyy-mm-dd string, or null if the
// text doesn't parse — this form still uses a plain text field rather than
// a native date picker (matches the original design).
function parseRuDate(text) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec((text || '').trim())
  if (!m) return null
  const [, d, mo, y] = m
  const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
  const parsed = new Date(iso + 'T12:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0,10) === iso ? iso : null
}

// The reverse of parseRuDate, used to prefill the date field when editing an
// existing event (whose date is stored as ISO in the database).
function isoToRuDate(iso) {
  if (!iso) return ''
  const [y, mo, d] = iso.split('-')
  if (!y || !mo || !d) return ''
  return `${d}.${mo}.${y}`
}

function parseTime(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec((text || '').trim())
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null
  return `${m[1].padStart(2, '0')}:${m[2]}`
}

import {customSeries} from '../lib/planning.mjs'
export default function EventCreate(){
  const [params]=useSearchParams()
  const {id}=useParams()
  const copy=id?null:params.get('copy')
  return <Editor key={id||'new:'+(copy||'')} copy={copy}/>
}
function Editor({copy}) {
  const [slots,setSlots]=useState([])
  const { user } = useAuth()
  const navigate = useNavigate()
  const { id: eventId } = useParams()
  const isEdit = Boolean(eventId)
  const prefill=Boolean(eventId||copy)
  const [count,setCount]=useState(1),[step,setStep]=useState(7)
  const [when,setWhen]=useState(''),[scheduled,setScheduled]=useState(false)
  const [prices,setPrices]=useState({})

  const [plan,setPlan] = useState([])
  const {lang}=useLanguage()
  const [allowHolds,setAllowHolds]=useState(false)
  const [layout,setLayout]=useState({columns:0,aisle:false})
  const [tiers, setTiers] = useState([])
  const [freeRegistrationEnabled, setFreeRegistrationEnabled] = useState(false)
  const [address, setAddress] = useState('')
  const [preview,setPreview] = useState(null)
  const [dirty,setDirty] = useState(false)
  const saveLock = useRef(false)
  const [invalidName,setInvalidName] = useState('')
  const alertRef = useRef(null)
  useEffect(()=>{
    if (!dirty) return
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  },[dirty])
  const changed = () => {
    setDirty(true)
    setInvalidName('')
    setPreview(null)
    setError('')
  }
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')
  useEffect(()=>{
    if (saved || (error && !invalidName)) alertRef.current?.focus()
  },[error,saved,invalidName])
  const [submitting, setSubmitting] = useState(false)
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState(null)
  const [coverIsRemote, setCoverIsRemote] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [uploadingCover, setUploadingCover] = useState(false)
  const coverInputRef = useRef(null)

  // Prefill state (edit mode only) — kept separate from the plain
  // uncontrolled <input defaultValue> fields the create form used, since
  // those only apply on first mount and this data may still be loading then.
  const [loadingEvent, setLoadingEvent] = useState(prefill)
  const [loadError, setLoadError] = useState('')
  const [slug, setSlug] = useState(null)
  const [moderationNote,setModerationNote]=useState('')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Концерт')
  const [ageRating, setAgeRating] = useState('12+')
  const [description, setDescription] = useState('')
  const [dateText, setDateText] = useState('')
  const [timeText, setTimeText] = useState('')
  const [city, setCity] = useState('')
  const [venue, setVenue] = useState('')

  useEffect(() => {
    if (!prefill || !user) return
    let active = true
    getEvent(eventId||copy)
      .then((ev) => {
        if (!active) return
        if (!ev || ev.organizerId !== user.id) {
          setLoadError('Событие не найдено или недоступно для редактирования.')
          return
        }
        setSlug(copy?null:ev.id)
        if(!copy){
          setScheduled(ev.scheduled)
          if(ev.publishAt)setWhen(new Date(Date.parse(ev.publishAt)+10800000).toISOString().slice(0,16))
          setPrices(Object.fromEntries(ev.prices.map(r=>[r.id,String(r.price)])))
        }
        setModerationNote(copy?'':ev.moderationNote||'')
        setFreeRegistrationEnabled(ev.freeRegistrationEnabled)
        setAddress(ev.address || '')
        setTitle(ev.title || '')
        setCategory(ev.category || 'Концерт')
        setAgeRating(ev.ageRating || '12+')
        setDescription(ev.description || '')
        setDateText(copy?'':isoToRuDate(ev.rawDate))
        setTimeText(ev.time || '')
        setCity(ev.city || '')
        setVenue(ev.venue || '')
        if (ev.coverImageUrl) {
          setCoverPreview(ev.coverImageUrl)
          setCoverIsRemote(true)
        }
        setAllowHolds(ev.holdsEnabled)
        setLayout(ev.layout)
        if(copy){
          const source=ev.tierPlan.length?ev.tierPlan:ev.tiers.filter(t=>!t.archived&&t.price>0)
          setPlan(source.map(t=>({name:t.name,price:String(t.price),capacity:String(t.capacity),start:'',end:''})))
          return
        }
        setPlan(ev.tierPlan)
        setTiers(
          ev.tiers.length
            ? ev.tiers.map((t) => ({ id: t.id, archived:t.archived, name: t.name, price: String(t.price), qty: String(t.capacity), sold: t.sold || 0 }))
            : []
        )
      })
      .catch(() => active && setLoadError('Не удалось загрузить событие.'))
      .finally(() => active && setLoadingEvent(false))
    return () => {
      active = false
    }
  }, [prefill, eventId, copy, user?.id])

  const acceptCoverFile = (file) => {
    if (!file) return
    setCoverError('')
    if (!ALLOWED_COVER_TYPES.includes(file.type)) {
      setCoverError('Поддерживаются только JPG, PNG и WEBP.')
      return
    }
    if (file.size > MAX_COVER_BYTES) {
      setCoverError('Файл больше 5 МБ — выберите изображение меньшего размера.')
      return
    }
    changed()
    if (coverInputRef.current) coverInputRef.current.value = ''
    setCoverFile(file)
    setCoverPreview((prev) => {
      if (prev && !coverIsRemote) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    setCoverIsRemote(false)
  }

  const removeCover = () => {
    setCoverPreview((prev) => {
      if (prev && !coverIsRemote) URL.revokeObjectURL(prev)
      return null
    })
    changed()
    setCoverFile(null)
    setCoverIsRemote(false)
    setCoverError('')
    if (coverInputRef.current) coverInputRef.current.value = ''
  }

  const buildAndSave = async (formEl, publish) => {
    if (saveLock.current || saved) return
    setError('')

    const form = new FormData(formEl)
    const formTitle = (isEdit ? title : form.get('title')?.toString())?.trim()
    const formCategory = isEdit ? category : form.get('category')?.toString()
    const formAgeRating = isEdit ? ageRating : form.get('ageRating')?.toString()
    const formDescription = (isEdit ? description : form.get('description')?.toString())?.trim()
    const dateRaw = isEdit ? dateText : form.get('date')?.toString()
    const timeRaw = isEdit ? timeText : form.get('time')?.toString()
    const formCity = (isEdit ? city : form.get('city')?.toString())?.trim()
    const formVenue = (isEdit ? venue : form.get('venue')?.toString())?.trim()

    const eventDate = parseRuDate(dateRaw)
    const eventTime = parseTime(timeRaw)
    const invalid = (name, message) => {
      setInvalidName(name)
      setError(message)
      formEl.elements.namedItem(name)?.focus()
    }
    if (!formTitle) return invalid('title','Укажите название события.')
    if (!eventDate) return invalid('date','Укажите существующую дату в формате дд.мм.гггг.')
    if (publish && eventDate < dateKey()) return invalid('date','Для модерации выберите сегодняшнюю или будущую дату.')
    if (!eventTime) return invalid('time','Укажите время начала от 00:00 до 23:59.')
    if (!formCity) return invalid('city','Укажите город.')
    if (!formVenue) return invalid('venue','Укажите площадку.')

    setInvalidName('')
    const publishAt=when?when+':00+03:00':null
    if(when&&(!Number.isFinite(Date.parse(publishAt))||when>=eventDate+'T'+eventTime||Date.parse(publishAt)<=Date.now())){
      setError('Выберите будущее время публикации до начала события или очистите дату.');return
    }
    const priceRequests=freeRegistrationEnabled?[]:tiers.filter(r=>!r.archived&&!r.sold&&prices[r.id]&&Number(prices[r.id])!==Number(r.price))
      .map(r=>({id:r.id,previous:Number(r.price),price:Number(prices[r.id])}))
    if(priceRequests.length>10||priceRequests.some(r=>!Number.isInteger(r.price)||r.price<1||r.price>1000000)){
      setError('Проверьте цены. До 10 изменений за раз, от 1 до 1 000 000 ₽.');return
    }
    const tierPlan = freeRegistrationEnabled || tiers.length ? [] : plan.map(row=>({...row,name:row.name.trim()}))
    if(tierPlan.length>10){setError('Для одной афиши доступно до 10 тарифов.');return}
    const issue=checkPlan(tierPlan,eventDate+'T'+eventTime)
    if(issue){setInvalidName('');setError(issue);return}
    if(!isEdit&&count>1&&step===0){
      try{customSeries({event_date:eventDate,event_time:eventTime,tier_plan:tierPlan},count,slots)}
      catch{setError(lang==='tg'?'Сана ва вақти ҳар намоишро бо тартиби афзоиш нишон диҳед.':'Заполните все сеансы по порядку. Каждый следующий должен начинаться позже предыдущего.');return}
    }
    saveLock.current = true
    setSubmitting(true)
    try {
      // The slug doubles as the storage path for the cover, so it has to
      // exist before the upload — reuse the event's own slug when editing,
      // otherwise mint a fresh one (createEvent then reuses this exact
      // slug instead of minting its own).
      const eventSlug = slug || generateEventSlug()
      let coverImageUrl = coverIsRemote ? (copy?coverPreview:undefined) : null

      if (coverFile) {
        setUploadingCover(true)
        const ext = COVER_EXTENSIONS[coverFile.type]
        if (!ext) throw new Error('Unsupported cover type')
        const path = `${user.id}/${eventSlug}-${crypto.randomUUID()}.${ext}`
        const { error: uploadErr } = await supabase.storage
          .from('event-covers')
          .upload(path, coverFile, { cacheControl: '3600', upsert: false, contentType: coverFile.type })
        setUploadingCover(false)
        if (uploadErr) {
          setError('Не удалось загрузить обложку: ' + (uploadErr.message || 'ошибка загрузки'))
          setSubmitting(false)
          return
        }
        const { data: pub } = supabase.storage.from('event-covers').getPublicUrl(path)
        coverImageUrl = pub?.publicUrl || null
      } else if (!coverIsRemote && !coverPreview) {
        // Cover was explicitly removed (or never set) — clear it in edit
        // mode; in create mode this is just the default "no cover" value.
        coverImageUrl = null
      }

      if (isEdit) {
        await updateEvent(eventId, {
          publishAt,priceRequests,
          title: formTitle,
          category: formCategory,
          ageRating: formAgeRating,
          description: formDescription,
          eventDate,
          eventTime,
          city: formCity,
          venue: formVenue,
          address: address.trim() || null,
          freeRegistrationEnabled, tierPlan,
          holdsEnabled: allowHolds&&!freeRegistrationEnabled&&!!(tiers.length||tierPlan.length),
          layout: freeRegistrationEnabled||(!tiers.length&&!tierPlan.length)?{columns:0,aisle:false}:layout,
          publish,
          coverImageUrl,
          tiers: [],
          removedTierIds: [],
        })
      } else {
        await createEvent({
          publishAt,count,step,slots,
          organizerId: user.id,
          title: formTitle,
          category: formCategory,
          ageRating: formAgeRating,
          description: formDescription,
          eventDate,
          eventTime,
          city: formCity,
          venue: formVenue,
          address: address.trim() || null,
          freeRegistrationEnabled, tierPlan,
          holdsEnabled: allowHolds&&!freeRegistrationEnabled&&!!(tiers.length||tierPlan.length),
          layout: freeRegistrationEnabled||(!tiers.length&&!tierPlan.length)?{columns:0,aisle:false}:layout,
          tiers: [],
          publish,
          slug: eventSlug,
          coverImageUrl: coverImageUrl || null,
        })
      }
      setDirty(false)
      setSaved(publish ? 'pending' : 'draft')
      setTimeout(() => navigate('/organizer'), 1200)
    } catch (err) {
      setError(err.message || 'Не удалось сохранить событие.')
    } finally {
      setUploadingCover(false)
      saveLock.current = false
      setSubmitting(false)
    }
  }

  if (prefill && loadingEvent) {
    return (
      <OrganizerShell active="events">
        <div className="text-sm text-muted py-8 text-center">Загружаем событие…</div>
      </OrganizerShell>
    )
  }

  if (prefill && loadError) {
    return (
      <OrganizerShell active="events">
        <div className="bg-danger/10 border border-danger/25 text-danger text-sm font-semibold rounded-xl px-4 py-3.5">
          {loadError}
        </div>
      </OrganizerShell>
    )
  }

  return (
    <OrganizerShell active="events">
      <div className="flex items-center gap-2 text-[13px] text-muted mb-3.5 sm:mb-4">
        <Link to="/organizer">Мои события</Link>
        <span>/</span>
        <span className="text-ink-2 font-semibold">{isEdit ? title || 'Редактирование' : 'Новое событие'}</span>
      </div>

      <div className="text-xl sm:text-[28px] font-bold tracking-tight text-ink-2 mb-6 sm:mb-7">
        {isEdit ? 'Редактировать событие' : copy?'Копия события':'Создать событие'}
      </div>

      <p className="text-sm text-muted mb-4">Новые и изменённые афиши публикуются после проверки редакцией. При редактировании опубликованной афиши она временно скрывается до повторного одобрения.</p>
      {copy&&<p className="mb-4 font-semibold">Укажите новую дату. Заказы, гости, промокоды и сроки продаж не копируются.</p>}
      {moderationNote&&<p className="review-row">Комментарий редакции: {moderationNote}</p>}
      {isEdit && !scheduled && !freeRegistrationEnabled && tiers.some(t=>t.id&&Number(t.price)>0) && (
        <section className="max-w-[820px] bg-white border border-border rounded-2xl p-5 sm:p-7 mb-6">
          <h2 className="font-bold text-lg">Количество билетов по тарифам</h2>
          <p className="text-sm text-muted">Сохраняется отдельно от афиши до первого заказа. Цена и статус публикации не меняются.</p>
          {tiers.filter(t=>t.id&&Number(t.price)>0).map(t=><OrganizerCapacity key={t.id} tier={t} onSaved={qty=>setTiers(items=>items.map(r=>r.id===t.id?{...r,qty}:r))}/>)}
        </section>
      )}
      <form
        onChange={changed}
        onSubmit={(e) => {
          e.preventDefault()
          buildAndSave(e.target, true)
        }}
        className="max-w-[820px]"
      >
        <fieldset disabled={submitting || !!saved} className="min-w-0">
        <p className="text-sm text-muted mb-4">Для сохранения укажите название, дату, время начала, город и площадку.</p>
        {/* BASICS */}
        <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 mb-5">
          <div className="text-[15px] sm:text-base font-bold text-ink-2 mb-4 sm:mb-5">
            Основная информация
          </div>
          <div className="mb-4">
            <Field
              label="Название события"
              name="title"
              issue={invalidName==='title' ? error : ''}
              placeholder="Например: Джаз в парке: зима"
              value={prefill ? title : undefined}
              onChange={prefill ? (e) => setTitle(e.target.value) : undefined}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <Select
              label="Категория"
              name="category"
              defaultValue="Концерт"
              options={[...new Set([...CATEGORIES, category])]}
              value={prefill ? category : undefined}
              onChange={prefill ? (e) => setCategory(e.target.value) : undefined}
            />
            <Select
              label="Возрастное ограничение"
              name="ageRating"
              defaultValue="12+"
              options={['0+', '6+', '12+', '16+', '18+']}
              value={prefill ? ageRating : undefined}
              onChange={prefill ? (e) => setAgeRating(e.target.value) : undefined}
            />
          </div>
          <label className="block">
            <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#4A473F] mb-2">
              Описание
            </span>
            <textarea
              name="description"
              rows={3}
              placeholder="Расскажите гостям, что их ждёт на событии — программу, атмосферу, хедлайнеров."
              value={prefill ? description : undefined}
              onChange={prefill ? (e) => setDescription(e.target.value) : undefined}
              className="w-full border border-border-2 bg-white rounded-[10px] px-4 py-[13px] text-sm text-ink-2 placeholder:text-muted outline-none focus:border-teal resize-none"
            />
          </label>
        </div>

        {/* DATE & VENUE */}
        <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 mb-5">
          <div className="text-[15px] sm:text-base font-bold text-ink-2 mb-4 sm:mb-5">
            Дата и место проведения
          </div>
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <Field
              label="Дата"
              name="date"
              issue={invalidName==='date' ? error : ''}
              placeholder="дд.мм.гггг"
              value={dateText}
              onChange={e=>setDateText(e.target.value)}
            />
            <Field
              label="Время начала"
              name="time"
              issue={invalidName==='time' ? error : ''}
              placeholder="чч:мм"
              value={prefill ? timeText : undefined}
              onChange={prefill ? (e) => setTimeText(e.target.value) : undefined}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field
              label="Город"
              name="city"
              issue={invalidName==='city' ? error : ''}
              placeholder="Например: Москва"
              value={prefill ? city : undefined}
              onChange={prefill ? (e) => setCity(e.target.value) : undefined}
            />
            <Field
              label="Площадка / адрес"
              name="venue"
              issue={invalidName==='venue' ? error : ''}
              placeholder="Название площадки, улица, дом"
              value={prefill ? venue : undefined}
              onChange={prefill ? (e) => setVenue(e.target.value) : undefined}
            />
          </div>
        </div>

        {/* COVER */}
        <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 mb-5">
          <div className="text-[15px] sm:text-base font-bold text-ink-2 mb-4 sm:mb-5">
            Обложка события
          </div>

          <input
            id="event-cover-file" ref={coverInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => acceptCoverFile(e.target.files?.[0])}
          />
          {coverPreview ? (
            <div className="relative rounded-xl overflow-hidden border border-border-2">
              <img src={coverPreview} alt="Превью обложки" className="w-full h-[160px] sm:h-[200px] object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0 pointer-events-none" />
              <div className="absolute bottom-3 right-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="text-[12px] font-semibold text-ink bg-cream/95 px-3 py-1.5 rounded-lg hover:opacity-90"
                >
                  Заменить
                </button>
                <button
                  type="button"
                  onClick={removeCover}
                  className="text-[12px] font-semibold text-cream bg-ink/80 px-3 py-1.5 rounded-lg hover:opacity-90"
                >
                  Удалить
                </button>
              </div>
              {uploadingCover && (
                <div className="absolute inset-0 bg-ink/60 flex items-center justify-center text-cream text-[13px] font-semibold">
                  Загружаем…
                </div>
              )}
            </div>
          ) : (
            <label htmlFor="event-cover-file"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                acceptCoverFile(e.dataTransfer.files?.[0])
              }}
              className="border-[1.5px] border-dashed border-border-2 rounded-xl px-6 py-7 sm:py-8 flex flex-col items-center gap-2 cursor-pointer hover:border-teal transition-colors"
            >

              <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                <path d="M12 4 V16 M6 10 L12 4 L18 10" stroke="#B7B2A5" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 18 H20" stroke="#B7B2A5" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <div className="text-[12.5px] sm:text-[13px] text-muted text-center">
                Перетащите изображение или <span className="text-teal-deep font-semibold">выберите файл</span>
              </div>
              <div className="text-[10.5px] sm:text-[11px] text-muted-light">
                JPG, PNG, WEBP до 5 МБ — рекомендуем 1600×900. Без обложки используется фирменный градиент.
              </div>
            </label>
          )}
          {coverError && <div className="text-[12.5px] text-danger font-semibold mt-2.5">{coverError}</div>}
        </div>

        <div className="bg-white border border-border rounded-2xl p-5 sm:p-7 mb-6">
          <h2 className="text-base font-bold mb-3">Участие в событии</h2>
          <label className="flex items-start gap-3"><input type="checkbox" disabled={plan.length>0&&!tiers.length} className="mt-1 accent-teal-deep" checked={freeRegistrationEnabled} onChange={e=>setFreeRegistrationEnabled(e.target.checked)}/><span><strong>Открыть бесплатную регистрацию</strong><span className="block text-sm text-muted mt-1">Только для событий с бесплатным участием. Запись означает намерение посетить событие, не является билетом и не гарантирует место. Продажи выключены.</span></span></label>
          <div className="mt-4"><Field label="Адрес (необязательно)" value={address} onChange={e=>setAddress(e.target.value)} placeholder="Улица, дом"/></div>
        </div>
        {!freeRegistrationEnabled && (tiers.length
          ? <p className="text-sm text-muted mb-6">Запросить изменение цен можно в разделе «Планирование».</p>
          : <TierPlan rows={plan} onChange={rows=>{changed();setPlan(rows)}}/>)}

        {!freeRegistrationEnabled&&(tiers.length>0||plan.length>0)&&<label className="block p-4 bg-white rounded-xl mb-4">
          <input type="checkbox" checked={allowHolds} onChange={e=>setAllowHolds(e.target.checked)}/>{' '}
          {lang==='tg'?'Банд кардани ҷойҳо то 10 дақиқа бе пардохт':'Разрешить бронь до 10 минут без оплаты'}
          <small className="block mt-2">{lang==='tg'?'Тағйири тариф ё аз нашр гирифтани эълон бандҳоро бекор мекунад.':'Изменение тарифов или снятие афиши с публикации отменит активные брони.'}</small>
        </label>}
        {!freeRegistrationEnabled&&(tiers.length>0||plan.length>0)&&<SeatEditor layout={layout} setLayout={setLayout}
          tiers={tiers.length?tiers.map(r=>({...r,capacity:r.qty})):plan}/>}
        <EventPlanning edit={isEdit} day={parseRuDate(dateText)} count={count} setCount={setCount} step={step} setStep={setStep} slots={slots} setSlots={setSlots}
          when={when} setWhen={setWhen} scheduled={scheduled} rows={freeRegistrationEnabled?[]:tiers.length?tiers:plan} prices={prices} setPrices={setPrices}/>
        <button type="button" className="secondary-action mb-4" aria-expanded={!!preview}
          onClick={e=>setPreview(preview ? null : Object.fromEntries(new FormData(e.currentTarget.form)))}>
          {preview ? 'Скрыть предпросмотр' : 'Предпросмотр афиши'}
        </button>
        {preview && <section aria-label="Предпросмотр афиши" className="rounded-2xl bg-ink text-cream overflow-hidden mb-5 break-words">
          {coverPreview && <img className="w-full max-h-80 object-contain" src={coverPreview} alt="" />}
          <div className="p-5 sm:p-7">
            <p className="text-teal text-sm">{preview.category} · {preview.ageRating}</p>
            <h2 className="font-bold text-2xl my-3">{preview.title.trim() || 'Без названия'}</h2>
            <p>{isoToRuDate(parseRuDate(preview.date)) || 'Уточните дату'} · {parseTime(preview.time) || 'Уточните время'}</p>
            <p>{[preview.city,preview.venue,address].filter(Boolean).join(' · ')}</p>
            <p className="whitespace-pre-wrap my-4">{preview.description}</p>
            <p className="text-sm">{freeRegistrationEnabled ? 'Бесплатная регистрация' : 'Продажи отключены'}</p>
          </div>
        </section>}
        {/* ACTIONS */}
        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={(e) => buildAndSave(e.target.form, false)}
            className="border border-border-2 text-ink-2 font-semibold text-sm px-5 py-3.5 rounded-[10px] disabled:opacity-60"
          >
            {isEdit ? 'Снять с публикации (черновик)' : 'Сохранить черновик'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="bg-teal text-ink font-semibold text-sm px-5 py-3.5 rounded-[10px] hover:opacity-85 transition-opacity disabled:opacity-60"
          >
            Отправить на модерацию
          </button>
        </div>
        </fieldset>
      {error && !invalidName && (
        <div ref={alertRef} tabIndex={-1} role="alert" className="mt-4 bg-danger/10 border border-danger/25 text-danger text-sm font-semibold rounded-xl px-4 py-3.5 mb-6">
          {error}
        </div>
      )}

      {saved && (
        <div ref={alertRef} tabIndex={-1} role="status" className="mt-4 bg-teal/[0.12] border border-teal/30 text-teal-deep text-sm font-semibold rounded-xl px-4 py-3.5 mb-6">
          {count>1?'Событий создано: '+count+'.':saved === 'draft' ? 'Черновик сохранён.' : 'Афиша отправлена на модерацию.'} Открываем список событий…
        </div>
      )}

      </form>
    </OrganizerShell>
  )
}

