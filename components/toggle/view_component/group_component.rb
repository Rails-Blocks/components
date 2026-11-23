# frozen_string_literal: true

module Toggle
  # A group of toggles: a formatting toolbar, a row of outline toggles, or a segmented control.
  #
  #   <%= render Toggle::GroupComponent.new(label: "Text alignment", required: true) do |group| %>
  #     <% group.with_item(value: "left", label: "Align left", pressed: true) do %><svg …></svg><% end %>
  #     <% group.with_item(value: "center", label: "Align center") do %><svg …></svg><% end %>
  #   <% end %>
  #
  #   <%= render Toggle::GroupComponent.new(label: "Time range", variant: :segmented, name: "range") do |group| %>
  #     <% group.with_item(value: "week", pressed: true).with_content("Week") %>
  #     <% group.with_item(value: "month").with_content("Month") %>
  #   <% end %>
  #
  # The group is one tab stop: arrow keys, Home and End move between items.
  # A required single-select group (every :segmented group by default) renders as a radiogroup:
  # items are role="radio" with aria-checked, and the arrow keys also select, like native radios.
  class GroupComponent < ViewComponent::Base
    VARIANTS = %i[toolbar outline segmented].freeze

    ITEM_VARIANTS = { toolbar: :ghost, outline: :outline, segmented: :segmented }.freeze

    CONTAINER_CLASSES = {
      toolbar: {
        sm: "inline-flex items-center gap-0.5 rounded-lg border border-black/10 bg-white p-0.5 shadow-xs dark:border-white/10 dark:bg-neutral-800",
        md: "inline-flex items-center gap-0.5 rounded-xl border border-black/10 bg-white p-1 shadow-xs dark:border-white/10 dark:bg-neutral-800",
        lg: "inline-flex items-center gap-1 rounded-2xl border border-black/10 bg-white p-1 shadow-xs dark:border-white/10 dark:bg-neutral-800"
      },
      outline: {
        sm: "inline-flex flex-wrap items-center gap-1.5",
        md: "inline-flex flex-wrap items-center gap-2",
        lg: "inline-flex flex-wrap items-center gap-2"
      },
      segmented: {
        sm: "relative inline-flex rounded-lg bg-neutral-100 p-0.5 inset-ring inset-ring-black/5 dark:bg-neutral-800 dark:inset-ring-white/5",
        md: "relative inline-flex rounded-[10px] bg-neutral-100 p-0.5 inset-ring inset-ring-black/5 dark:bg-neutral-800 dark:inset-ring-white/5",
        lg: "relative inline-flex rounded-[10px] bg-neutral-100 p-0.5 inset-ring inset-ring-black/5 dark:bg-neutral-800 dark:inset-ring-white/5"
      }
    }.freeze

    INDICATOR_CLASSES = "pointer-events-none absolute top-0 left-0 bg-white shadow-sm ring-1 ring-black/5 " \
                        "transition-[translate,width] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none " \
                        "dark:bg-neutral-600 dark:ring-white/10 forced-colors:bg-[Highlight] forced-colors:forced-color-adjust-none"

    ITEM_OPTIONS = %i[label pressed icon_only disabled classes html].freeze

    # Each item: a Toggle::Component with the group's variant and size.
    renders_many :items, lambda { |value:, **options|
      raise ArgumentError, "Every toggle group item needs a value" if value.to_s.empty?

      unknown = options.keys - ITEM_OPTIONS
      raise ArgumentError, "Unknown toggle group item option(s): #{unknown.join(', ')}" if unknown.any?

      @pressed_values << value.to_s if options[:pressed]
      Toggle::Component.new(value: value, variant: ITEM_VARIANTS.fetch(@variant), size: @size, group_item: true, radio: radio?, **options)
    }

    # @param label [String] Accessible name for the group (aria-label). Required.
    # @param variant [Symbol] :toolbar (ghost items in a bordered bar), :outline (separate bordered toggles) or :segmented (sliding indicator)
    # @param size [Symbol] :sm, :md or :lg
    # @param multiple [Boolean] Several items can be pressed at once. Not available for :segmented.
    # @param required [Boolean] Keep at least one item pressed. Defaults to true for :segmented, false otherwise.
    # @param name [String] Renders a hidden input that submits the pressed values, comma-separated
    # @param classes [String] Extra classes for the group
    # @param html [Hash] Extra attributes for the group (data, aria, id…)
    def initialize(label:, variant: :toolbar, size: :md, multiple: false, required: nil, name: nil, classes: nil, html: {})
      super()
      @variant = variant.to_sym
      @size = size.to_sym
      raise ArgumentError, "variant must be one of #{VARIANTS.join(', ')}" unless VARIANTS.include?(@variant)
      raise ArgumentError, "size must be one of #{Toggle::Component::SIZES.join(', ')}" unless Toggle::Component::SIZES.include?(@size)
      raise ArgumentError, "label is required: it names the group for screen readers" if label.to_s.strip.empty?
      raise ArgumentError, "a :segmented group is single-select; use :toolbar or :outline with multiple: true" if multiple && segmented?

      @label = label
      @multiple = multiple
      @required = required.nil? ? segmented? : required
      @name = name
      @classes = classes
      @html = html
      @pressed_values = []
    end

    def before_render
      raise ArgumentError, "Toggle::GroupComponent needs at least one item" if items.empty?
    end

    def segmented?
      @variant == :segmented
    end

    # One item always selected: screen readers announce a radio group ("radio button, 2 of 3, checked").
    def radio?
      @required && !@multiple
    end

    def group_attributes
      data = { controller: "toggle-button" }
      data[:toggle_button_multiple_value] = "true" if @multiple
      data[:toggle_button_required_value] = "true" if @required

      @html.merge(
        # Both roles tell screen reader users that arrow keys move between items.
        role: radio? ? "radiogroup" : "toolbar",
        class: [CONTAINER_CLASSES.fetch(@variant).fetch(@size), @classes, @html[:class]].compact.join(" "),
        aria: { label: @label }.merge(@html[:aria] || {}),
        data: data.merge(@html[:data] || {})
      )
    end

    def indicator_classes
      [INDICATOR_CLASSES, @size == :sm ? "rounded-md" : "rounded-lg"].join(" ")
    end

    def hidden_input?
      !@name.nil?
    end

    def hidden_input
      hidden_field_tag(@name, @pressed_values.join(","), id: nil, autocomplete: "off", data: { toggle_button_target: "input" })
    end
  end
end
