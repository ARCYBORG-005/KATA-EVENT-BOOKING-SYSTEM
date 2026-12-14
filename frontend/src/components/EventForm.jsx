import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import Modal from './Modal';
import { api } from '../api';
import { CATEGORIES, toLocalInput } from '../utils';

const Input = ({ control, name, label, rules, ...rest }) => (
  <div>
    <label className="label" htmlFor={name}>{label}</label>
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState: { error } = {} }) => (
        <div>
          <input
            id={name}
            className={`field ${error ? 'border-red-500 focus:ring-red-500' : ''}`}
            {...field}
            {...rest}
          />
          {error && <p className="text-red-600 text-sm mt-1" role="alert">{error.message}</p>}
        </div>
      )}
    />
  </div>
);

const Select = ({ control, name, label, options, rules, ...rest }) => (
  <div>
    <label className="label" htmlFor={name}>{label}</label>
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState: { error } = {} }) => (
        <div>
          <select
            id={name}
            className={`field ${error ? 'border-red-500 focus:ring-red-500' : ''}`}
            {...field}
            {...rest}
          >
            {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
          {error && <p className="text-red-600 text-sm mt-1" role="alert">{error.message}</p>}
        </div>
      )}
    />
  </div>
);

/** Popup for adding a new category: id is auto-filled, name is required, description optional. */
export function CategoryModal({ onClose, onCreated }) {
  const [id] = useState(() => Math.floor(Math.random() * 90000) + 1000);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ mode: 'onChange' });

  const submit = async (data) => {
    setError('');
    try {
      await api.createCategory({ name: data.name, description });
      onCreated?.();
      onClose();
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title="Add category" onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} className="space-y-3">
        <div><label className="label" htmlFor="category-id">ID</label>
          <input id="category-id" className="field" value={id} disabled /></div>
        <div>
          <label className="label" htmlFor="category-name">Name</label>
          <Controller
            name="name"
            control={control}
            rules={{
              required: 'Category name is required',
              minLength: { value: 2, message: 'Category name must be at least 2 characters' },
              maxLength: { value: 100, message: 'Category name must be at most 100 characters' },
              validate: (value) => {
                if (!value?.trim()) return 'Category name is required';
                return true;
              },
            }}
            render={({ field, fieldState: { error: fieldError } }) => (
              <div>
                <input
                  id="category-name"
                  className={`field ${fieldError ? 'border-red-500 focus:ring-red-500' : ''}`}
                  {...field}
                />
                {fieldError && <p className="text-red-600 text-sm mt-1" role="alert">{fieldError.message}</p>}
              </div>
            )}
          />
        </div>
        <div><label className="label" htmlFor="category-desc">Description</label>
          <textarea id="category-desc" rows={4} className="field" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary">Create category</button>
        </div>
      </form>
    </Modal>
  );
}

/** Admin form to create or edit an event. `event` is null when creating. */
export default function EventForm({ event, onClose, onDone }) {
  const defaultValues = {
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    description: event?.description ?? '',
    category: event?.category ?? CATEGORIES[0],
    dateTime: toLocalInput(event?.dateTime),
    price: event?.price ?? '',
    seatsAvailable: event?.seatsAvailable ?? '',
  };

  const {
    control,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm({ defaultValues, mode: 'onSubmit', reValidateMode: 'onChange' });

  const [error, setFormError] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  const submit = async (data) => {
    setFormError('');
    try {
      const body = {
        ...data,
        dateTime: new Date(data.dateTime).toISOString(),
        price: Number(data.price),
        seatsAvailable: Number(data.seatsAvailable),
      };
      event ? await api.updateEvent(event.id, body) : await api.createEvent(body);
      onDone(event ? 'Event updated' : 'Event created');
    } catch (err) {
      setFormError(err.message);
    }
  };

  return (
    <Modal title={event ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} className="space-y-2">
        <Input
          control={control}
          name="code"
          label="Event code"
          rules={{
            required: 'Event code is required',
            minLength: { value: 2, message: 'Code must be at least 2 characters' },
            maxLength: { value: 20, message: 'Code must be at most 20 characters' },
          }}
        />
        <Input
          control={control}
          name="name"
          label="Name"
          rules={{
            required: 'Event name is required',
            minLength: { value: 2, message: 'Name must be at least 2 characters' },
            maxLength: { value: 100, message: 'Name must be at most 100 characters' },
          }}
        />
        <Input
          control={control}
          name="venue"
          label="Venue"
          rules={{
            required: 'Venue is required',
            minLength: { value: 2, message: 'Venue must be at least 2 characters' },
            maxLength: { value: 100, message: 'Venue must be at most 100 characters' },
          }}
        />
        <div>
          <label className="label" htmlFor="description">Description</label>
          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <textarea
                id="description"
                rows={4}
                className="field"
                {...field}
              />
            )}
          />
        </div>
        <Select
          control={control}
          name="category"
          label="Category"
          options={CATEGORIES}
          rules={{ required: 'Category is required' }}
        />
        {event === null && (
          <button type="button" className="btn-ghost" onClick={() => setShowCategoryModal(true)}>Add category</button>
        )}
        <Input
          control={control}
          name="dateTime"
          label="Date and time"
          type="datetime-local"
          rules={{
            required: 'Date and time is required',
            validate: (value) => {
              if (!value) return true;
              const selected = new Date(value);
              const now = new Date();
              if (selected <= now) return 'Date and time must be in the future';
              return true;
            },
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            control={control}
            name="price"
            label="Ticket price (₹)"
            type="number"
            min="0"
            step="any"
            rules={{
              required: 'Ticket price is required',
              validate: (value) => {
                const num = Number(value);
                if (isNaN(num)) return 'Please enter a valid number';
                if (num < 0) return 'Price cannot be negative';
                return true;
              },
            }}
          />
          <Input
            control={control}
            name="seatsAvailable"
            label="Seats available"
            type="number"
            min="0"
            step="1"
            rules={{
              required: 'Seats available is required',
              validate: (value) => {
                const num = Number(value);
                if (isNaN(num)) return 'Please enter a valid number';
                if (num < 0) return 'Seats cannot be negative';
                if (!Number.isInteger(num)) return 'Seats must be a whole number';
                return true;
              },
            }}
          />
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary">{event ? 'Save changes' : 'Create event'}</button>
        </div>
      </form>
      {showCategoryModal && <CategoryModal onClose={() => setShowCategoryModal(false)} />}
    </Modal>
  );
}
