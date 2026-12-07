# frozen_string_literal: true

module DatePicker
  # A text field with a calendar popover (or an inline calendar), powered by the date-picker
  # Stimulus controller and Vanilla Calendar Pro. People can type ("next friday", "Dec 24") or pick;
  # the form submits an ISO value ("2026-12-05", "2026-12-05T14:30", "2026-12-01/2026-12-07"…).
  #
  #   <%= render DatePicker::Component.new(name: "task[due_on]", label: "Due date", value: @task.due_on) %>
  #   <%= render DatePicker::Component.new(name: "trip[dates]", label: "Trip dates", mode: :range, months: 2) %>
  class Component < ViewComponent::Base
    MODES = %i[date range multiple datetime time week month year].freeze
    PLACEMENTS = %w[top top-start top-end bottom bottom-start bottom-end left left-start left-end right right-start right-end].freeze
    PLACEHOLDERS = {
      date: "Pick or type a date",
      range: "Pick or type a date range",
      multiple: "Pick one or more dates",
      datetime: "Pick or type a date and time",
      time: "Pick or type a time",
      week: "Pick a week",
      month: "Pick a month",
      year: "Pick a year"
    }.freeze

    INPUT_CLASSES = "block w-full rounded-lg border-0 py-2 pl-3 pr-10 text-neutral-900 shadow-sm ring-1 ring-inset ring-neutral-300 placeholder:text-neutral-400 focus:ring-2 focus:ring-neutral-600 outline-hidden aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-500 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500 disabled:ring-neutral-200 dark:bg-neutral-700 dark:text-white dark:ring-neutral-600 dark:placeholder-neutral-400 dark:focus:ring-neutral-500 dark:disabled:bg-neutral-800 dark:disabled:text-neutral-400 dark:disabled:ring-neutral-700 text-base/6 sm:text-sm/6"
    TOGGLE_CLASSES = "absolute inset-y-0 right-0 flex items-center rounded-r-lg px-2.5 text-neutral-500 hover:text-neutral-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-600 disabled:pointer-events-none disabled:opacity-50 dark:text-neutral-400 dark:hover:text-white"
    LABEL_CLASSES = "mb-1.5 block text-sm font-medium text-neutral-700 dark:text-neutral-200"
    HINT_CLASSES = "mt-1.5 text-xs text-neutral-500 dark:text-neutral-400"
    ERROR_CLASSES = "mt-1.5 text-xs text-red-600 dark:text-red-400"
    CARD_CLASSES = "inline-flex max-w-full flex-col rounded-xl border border-black/10 bg-white shadow-xs dark:border-white/10 dark:bg-neutral-800"

    attr_reader :mode, :name, :label, :input_id, :hint, :hint_id, :error, :error_id, :placeholder,
                :start_name, :end_name, :required, :disabled

    # @param name [String] Field name, e.g. "task[due_on]". The form submits the ISO value under it.
    #   In :multiple mode, a name ending in "[]" submits one field per date.
    # @param label [String] Visible label
    # @param mode [Symbol] :date, :range, :multiple, :datetime, :time, :week, :month or :year (default: :date)
    # @param value [Date, Time, String, Range, Array] Initial value: a Date or Time, a Range or two-item Array for
    #   :range, an Array for :multiple, or an ISO string ("2026-12-05", "2026-12-05T14:30", "2026-W49", "2026-12", "14:30")
    # @param id [String] Input id (default: derived from name)
    # @param placeholder [String] Placeholder text (default: depends on the mode)
    # @param hint [String] Help text under the field
    # @param error [String] Server-side error shown under the field; marks the input invalid
    # @param inline [Boolean] Always-visible calendar instead of a popover (default: false)
    # @param start_name [String] :range only, submit the start date in its own field, e.g. "trip[starts_on]"
    # @param end_name [String] :range only, submit the end date in its own field, e.g. "trip[ends_on]"
    # @param months [Integer] Months shown side by side, one on small screens (default: 1)
    # @param format [String] Display format: "short", "medium", "long", "full", "iso" or tokens like "dd/MM/yyyy" (default: "medium")
    # @param locale [String] Locale for names, formats and typing, e.g. "fr-FR" (default: <html lang>)
    # @param first_weekday [Integer] 0 = Sunday … 6 = Saturday (default: from the locale)
    # @param hour_cycle [Integer] 12 or 24 (default: from the locale)
    # @param min [Date, String] Earliest selectable date
    # @param max [Date, String] Latest selectable date
    # @param disabled_dates [Array<Date, String, Range>] Dates or ranges that can't be picked
    # @param disabled_weekdays [Array<Integer>] Weekdays that can't be picked, e.g. [0, 6] for weekends
    # @param contiguous [Boolean] :range only: a range can't run over a disabled date, like a booked night
    # @param end_on_disabled [Boolean] With contiguous: the first disabled date can still end the range (a check-out)
    # @param enabled_dates [Array<Date, String, Range>] Only these dates or ranges can be picked
    # @param events [Hash] Days with a dot and a popup, e.g. { Date.new(2026, 12, 10) => "Launch" } (ranges allowed as keys)
    # @param holidays [Array<Date, String, Range>] Highlighted days that can still be picked
    # @param day_labels [Hash] A short label under each day, like a price: { Date.new(2026, 12, 10) => "$129" }
    # @param min_time [String] Earliest time for :time and :datetime, e.g. "09:00"
    # @param max_time [String] Latest time for :time and :datetime, e.g. "17:00"
    # @param minute_step [Integer] Minutes between time slots (default: 15)
    # @param time_control [Symbol] :list (time slots) or :sliders (hour and minute sliders) for :datetime (default: :list)
    # @param week_numbers [Boolean] Show ISO week numbers (default: false, always on in :week mode)
    # @param today_button [Boolean] Footer button for today, now, this week, this month or this year (default: false)
    # @param clear_button [Boolean] Footer button that clears the value (default: false)
    # @param close_on_select [Boolean] Close the popover once a value is complete (default: true)
    # @param animation [Boolean] Slide between months and fade between views, off with reduced motion (default: false)
    # @param swipe [Boolean] Swipe or drag the days to change the month (default: false)
    # @param placement [String] Popover placement, e.g. "top-start" (default: "bottom-start")
    # @param caption [Symbol] :label or :dropdown, month and year selects for dates far away like birthdays (default: :label)
    # @param required [Boolean] Required field (default: false)
    # @param disabled [Boolean] Disabled field (default: false)
    # @param classes [String] Additional CSS classes for the wrapper
    # @param input_class [String] Additional CSS classes for the input
    # @param html_options [Hash] Other HTML attributes for the wrapper (id, data, …)
    # rubocop:disable-next Metrics/ParameterLists
    def initialize(name: nil, label: nil, mode: :date, value: nil, id: nil, placeholder: nil, hint: nil, error: nil,
                   inline: false, start_name: nil, end_name: nil, months: 1, format: nil, locale: nil, first_weekday: nil,
                   hour_cycle: nil, min: nil, max: nil, disabled_dates: [], disabled_weekdays: [], contiguous: false, end_on_disabled: false,
                   enabled_dates: [], events: {},
                   holidays: [], day_labels: {}, min_time: nil, max_time: nil, minute_step: nil, time_control: :list, week_numbers: false, today_button: false, clear_button: false, close_on_select: true, animation: false, swipe: false,
                   placement: "bottom-start", caption: :label, required: false, disabled: false, classes: nil, input_class: nil, html_options: {})
      super()

      @mode = mode.to_sym
      raise ArgumentError, "mode must be one of #{MODES.join(', ')}" unless MODES.include?(@mode)

      @name = name.presence&.to_s
      @label = label.presence
      @value = value
      @input_id = id.presence || default_id
      @placeholder = placeholder || PLACEHOLDERS[@mode]
      @hint = hint.presence
      @hint_id = "#{@input_id}_hint" if @hint
      @error = error.presence
      @error_id = "#{@input_id}_error" if @error
      @inline = inline
      @start_name = start_name.presence if @mode == :range
      @end_name = end_name.presence if @mode == :range
      @months = months.to_i
      @format = format.presence
      @locale = locale.presence
      @first_weekday = first_weekday
      @hour_cycle = hour_cycle
      @min = iso_date(min)
      @max = iso_date(max)
      assign_disabled(disabled_dates:, disabled_weekdays:, contiguous:, end_on_disabled:)
      assign_calendar_extras(enabled_dates:, events:, holidays:, day_labels:, time_control:, animation:, swipe:)
      @min_time = min_time.presence
      @max_time = max_time.presence
      @minute_step = minute_step
      @week_numbers = week_numbers
      @today_button = today_button
      @clear_button = clear_button
      @close_on_select = close_on_select
      @placement = PLACEMENTS.include?(placement.to_s) ? placement.to_s : "bottom-start"
      @caption = caption.to_s
      @required = required
      @disabled = disabled
      @classes = classes
      @input_class = input_class
      @html_options = html_options
    end

    def inline?
      @inline
    end

    # The ISO value the form submits, e.g. "2026-12-05" or "2026-12-01/2026-12-07"
    def iso_value
      @iso_value ||= iso_for(@value).to_s
    end

    # "event[dates][]" in :multiple mode stays on the input: the controller adds one hidden field per date
    def array_field?
      @mode == :multiple && @name.to_s.end_with?("[]")
    end

    # A hidden field carries the ISO value from the first render, so it's there even before JavaScript runs
    def hidden_field?
      @name.present? && !array_field? && !range_fields?
    end

    def range_fields?
      @start_name.present? || @end_name.present?
    end

    def range_dates
      @range_dates ||= iso_value.split("/").then { |start, finish| [start, finish || start] }
    end

    def time_icon?
      @mode == :time
    end

    def wrapper_options
      options = @html_options.deep_dup
      options[:class] = [inline? ? CARD_CLASSES : "w-full max-w-sm", @classes, options[:class]].compact_blank.join(" ")
      if inline? && @label
        options[:role] ||= "group"
        options[:'aria-labelledby'] ||= label_id
      end
      options[:data] = controller_data.merge(options.fetch(:data, {}))
      options[:data][:controller] = ["date-picker", @html_options.dig(:data, :controller)].compact_blank.join(" ")
      options
    end

    def label_id
      "#{@input_id}_label"
    end

    def input_classes
      [INPUT_CLASSES, @input_class].compact_blank.join(" ")
    end

    def described_by
      [@error_id, @hint_id].compact.join(" ").presence
    end

    private

    # Only the values that differ from the controller's defaults
    def controller_data
      {
        mode: (@mode unless @mode == :date),
        initial: iso_value.presence,
        inline: inline? || nil,
        months: (@months if @months > 1),
        format: @format,
        locale: @locale,
        first_weekday: @first_weekday,
        hour_cycle: @hour_cycle,
        min: @min,
        max: @max,
        disabled_dates: (@disabled_dates.to_json if @disabled_dates.any?),
        disabled_weekdays: (@disabled_weekdays.to_json if @disabled_weekdays.any?),
        **@gaps,
        enabled_dates: (@enabled_dates.to_json if @enabled_dates.any?),
        events: (@events.to_json if @events.any?),
        holidays: (@holidays.to_json if @holidays.any?),
        day_labels: (@day_labels.to_json if @day_labels.any?),
        min_time: @min_time,
        max_time: @max_time,
        minute_step: @minute_step,
        time_control: ("sliders" if @time_control == "sliders"),
        week_numbers: @week_numbers || nil,
        today_button: @today_button || nil,
        clear_button: @clear_button || nil,
        close_on_select: (false unless @close_on_select),
        **@motion,
        placement: (@placement unless @placement == "bottom-start"),
        caption: ("dropdown" if @caption == "dropdown")
      }.compact.transform_keys { |key| :"date_picker_#{key}_value" }
    end

    # "task[due_on]" → "task_due_on", like Rails' field ids
    def default_id
      return "date_picker_#{SecureRandom.hex(4)}" unless @name

      @name.delete_suffix("[]").delete("]").tr("^-a-zA-Z0-9:.", "_")
    end

    def iso_for(value)
      return if value.blank?
      return value.to_s if value.is_a?(String) || value.is_a?(Integer)

      case @mode
      when :range
        dates = value.is_a?(Range) ? [value.begin, value.end] : Array.wrap(value)
        dates.compact.first(2).map { |date| iso_date(date) }.join("/")
      when :multiple then Array.wrap(value).map { |date| iso_date(date) }.join(",")
      when :datetime then value.respond_to?(:hour) ? value.strftime("%Y-%m-%dT%H:%M") : iso_date(value)
      when :time then value.strftime("%H:%M")
      when :week then value.strftime("%G-W%V")
      when :month then value.strftime("%Y-%m")
      when :year then value.strftime("%Y")
      else iso_date(value)
      end
    end

    def iso_date(value)
      return if value.blank?

      value.respond_to?(:strftime) ? value.to_date.iso8601 : value.to_s
    end

    # Days that can't be picked, and whether a range may run over them
    def assign_disabled(disabled_dates:, disabled_weekdays:, contiguous:, end_on_disabled:)
      @disabled_dates = Array.wrap(disabled_dates).map { |entry| disabled_entry(entry) }
      @disabled_weekdays = Array.wrap(disabled_weekdays).map(&:to_i)
      @gaps = { contiguous: contiguous || nil, end_on_disabled: end_on_disabled || nil }
    end

    # Available dates, events, holidays, day labels, the time control and motion, as the controller reads them
    def assign_calendar_extras(enabled_dates:, events:, holidays:, day_labels:, time_control:, animation:, swipe:)
      @enabled_dates = Array.wrap(enabled_dates).map { |entry| disabled_entry(entry) }
      @events = events.to_h.to_h { |dates, text| [disabled_entry(dates), text.to_s] }
      @holidays = Array.wrap(holidays).map { |entry| disabled_entry(entry) }
      @day_labels = day_labels.to_h.to_h { |date, text| [iso_date(date), text.to_s] }
      @time_control = time_control.to_s
      @motion = { animation: animation || nil, swipe: swipe || nil }
    end

    def disabled_entry(entry)
      entry.is_a?(Range) ? "#{iso_date(entry.begin)}:#{iso_date(entry.end)}" : iso_date(entry)
    end
  end
end
