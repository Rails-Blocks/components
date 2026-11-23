# frozen_string_literal: true

module Toggle
  # A two-state button driven by the `toggle-button` Stimulus controller.
  #
  #   <%= render Toggle::Component.new(label: "Bold") do %><svg …></svg><% end %>
  #   <%= render Toggle::Component.new(pressed: true, variant: :outline).with_content("Notify me") %>
  #
  # The state lives in `aria-pressed`, so style the content with `group-aria-pressed/toggle:` variants.
  # Inside a Toggle::GroupComponent the group builds these for you with `group.with_item(...)`.
  # Items of a required single-select group are radios: their state lives in `aria-checked`, so the
  # state classes below come in pairs (`aria-pressed:` and `aria-checked:`) and work in both cases.
  class Component < ViewComponent::Base
    VARIANTS = %i[ghost outline].freeze
    SIZES = %i[sm md lg].freeze

    BASE = "group/toggle inline-flex shrink-0 items-center justify-center whitespace-nowrap transition duration-150 ease-out select-none " \
           "disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 " \
           "focus-visible:outline-neutral-600 dark:focus-visible:outline-neutral-200"

    # Windows High Contrast replaces background colors, which would hide the pressed state.
    FORCED_COLORS_BG = "forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText] " \
                       "forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-checked:bg-[Highlight] " \
                       "forced-colors:aria-checked:text-[HighlightText] forced-colors:aria-checked:forced-color-adjust-none"

    VARIANT_CLASSES = {
      ghost: "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 aria-pressed:bg-neutral-200/80 aria-pressed:text-neutral-950 " \
             "aria-checked:bg-neutral-200/80 aria-checked:text-neutral-950 " \
             "dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100 dark:aria-pressed:bg-white/15 dark:aria-pressed:text-white " \
             "dark:aria-checked:bg-white/15 dark:aria-checked:text-white #{FORCED_COLORS_BG}",
      outline: "border border-black/10 bg-white text-neutral-600 shadow-xs hover:bg-neutral-50 hover:text-neutral-900 " \
               "aria-pressed:border-black/15 aria-pressed:bg-neutral-100 aria-pressed:text-neutral-950 aria-pressed:shadow-none aria-pressed:inset-shadow-xs " \
               "aria-checked:border-black/15 aria-checked:bg-neutral-100 aria-checked:text-neutral-950 aria-checked:shadow-none aria-checked:inset-shadow-xs " \
               "dark:border-white/10 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700/60 dark:hover:text-neutral-100 " \
               "dark:aria-pressed:border-white/20 dark:aria-pressed:bg-neutral-600 dark:aria-pressed:text-white " \
               "dark:aria-checked:border-white/20 dark:aria-checked:bg-neutral-600 dark:aria-checked:text-white #{FORCED_COLORS_BG}",
      # Segmented items sit on the sliding indicator of a Toggle::GroupComponent; they are never standalone.
      segmented: "relative font-medium text-neutral-500 hover:text-neutral-900 aria-pressed:text-neutral-950 aria-checked:text-neutral-950 " \
                 "dark:text-neutral-400 dark:hover:text-neutral-100 dark:aria-pressed:text-white dark:aria-checked:text-white " \
                 "forced-colors:aria-pressed:text-[HighlightText] forced-colors:aria-pressed:forced-color-adjust-none " \
                 "forced-colors:aria-checked:text-[HighlightText] forced-colors:aria-checked:forced-color-adjust-none"
    }.freeze

    # Icons without a size class get one that matches the toggle size.
    SIZE_CLASSES = {
      icon: {
        sm: "relative size-8 rounded-md after:absolute after:inset-x-0 after:-inset-y-1 [&_svg:not([class*='size-'])]:size-3.5",
        md: "size-9 rounded-lg [&_svg:not([class*='size-'])]:size-4",
        lg: "size-11 rounded-xl [&_svg:not([class*='size-'])]:size-5"
      },
      text: {
        sm: "relative h-8 gap-1.5 rounded-md px-2.5 text-sm font-medium after:absolute after:inset-x-0 after:-inset-y-1 [&_svg:not([class*='size-'])]:size-3.5",
        md: "h-9 gap-1.5 rounded-lg px-3 text-sm font-medium [&_svg:not([class*='size-'])]:size-4",
        lg: "h-11 gap-2 rounded-xl px-4 text-base font-medium [&_svg:not([class*='size-'])]:size-5"
      },
      segmented_icon: {
        sm: "h-7 w-8 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        md: "h-8 w-10 rounded-lg after:absolute after:inset-x-0 after:-inset-y-1 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-10 w-12 rounded-lg [&_svg:not([class*='size-'])]:size-5"
      },
      segmented_text: {
        sm: "h-7 gap-1 rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        md: "h-8 gap-1.5 rounded-lg px-3 text-sm after:absolute after:inset-x-0 after:-inset-y-1 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-10 gap-1.5 rounded-lg px-4 text-sm [&_svg:not([class*='size-'])]:size-4"
      }
    }.freeze

    attr_reader :value

    # @param label [String] Accessible name (aria-label). Required for icon-only toggles; leave nil when the content has visible text.
    # @param pressed [Boolean] Initial state, rendered as aria-pressed on the server
    # @param variant [Symbol] :ghost (no border) or :outline (bordered)
    # @param size [Symbol] :sm (32px), :md (36px) or :lg (44px). Segmented items are 4px shorter (28/32/40px) so the group is 32/36/44px.
    # @param icon_only [Boolean] Square shape for an icon. Defaults to true when a label is given.
    # @param value [String] Value reported in the change event (and submitted, inside a group)
    # @param name [String] Standalone only: renders a hidden input that submits "1" or "0"
    # @param disabled [Boolean] Disables the button; it keeps showing its state
    # @param classes [String] Extra classes for the button
    # @param html [Hash] Extra attributes for the button (data, aria, id…)
    def initialize(label: nil, pressed: false, variant: :ghost, size: :md, icon_only: nil, value: nil, name: nil,
                   disabled: false, classes: nil, html: {}, group_item: false, radio: false)
      super()
      @variant = variant.to_sym
      @size = size.to_sym
      @group_item = group_item
      allowed = group_item ? VARIANT_CLASSES.keys : VARIANTS
      raise ArgumentError, "variant must be one of #{allowed.join(', ')}" unless allowed.include?(@variant)
      raise ArgumentError, "size must be one of #{SIZES.join(', ')}" unless SIZES.include?(@size)
      raise ArgumentError, "name is for standalone toggles; pass name: to Toggle::GroupComponent instead" if name && group_item

      @label = label.presence
      @pressed = pressed ? true : false
      @icon_only = icon_only.nil? ? !@label.nil? : icon_only
      @value = value
      @name = name
      @disabled = disabled
      @classes = classes
      @html = html
      @radio = group_item && radio
    end

    def pressed?
      @pressed
    end

    def button_attributes
      data = { action: "toggle-button#toggle" }
      if @group_item
        data[:toggle_button_target] = "item"
      else
        data[:controller] = "toggle-button"
      end

      extra_data = (@html[:data] || {}).dup
      # Extra actions run after the toggle, they don't replace it.
      data[:action] = [data[:action], extra_data.delete(:action)].compact.join(" ")

      attributes = @html.merge(
        type: "button",
        value: @value,
        disabled: @disabled || nil,
        class: [BASE, VARIANT_CLASSES[@variant], size_classes, @classes, @html[:class]].compact.join(" "),
        role: (@radio ? "radio" : nil),
        aria: { label: @label, state_attribute => @pressed.to_s }.compact.merge(@html[:aria] || {}),
        data: data.merge(extra_data)
      )
      attributes.compact
    end

    def hidden_input?
      !@name.nil?
    end

    def hidden_input
      hidden_field_tag(@name, @pressed ? "1" : "0", id: nil, autocomplete: "off", data: { toggle_button_target: "input" })
    end

    private

    # Radios (items of a required single-select group) use aria-checked; every other toggle aria-pressed.
    def state_attribute
      @radio ? :checked : :pressed
    end

    def size_classes
      shape = @icon_only ? "icon" : "text"
      shape = "segmented_#{shape}" if @variant == :segmented
      SIZE_CLASSES.fetch(shape.to_sym).fetch(@size)
    end
  end
end
