# frozen_string_literal: true

module Progress
  class Component < ViewComponent::Base
    SIZES = {
      sm: "h-1",
      md: "h-2",
      lg: "h-3"
    }.freeze

    VARIANTS = {
      default: { track: "bg-neutral-900/10 dark:bg-white/15", indicator: "bg-neutral-900 dark:bg-white" },
      success: { track: "bg-green-500/15 dark:bg-green-400/20", indicator: "bg-green-500 dark:bg-green-400" },
      warning: { track: "bg-amber-500/15 dark:bg-amber-400/20", indicator: "bg-amber-500 dark:bg-amber-400" },
      danger: { track: "bg-red-500/15 dark:bg-red-400/20", indicator: "bg-red-500 dark:bg-red-400" }
    }.freeze

    # @param value [Numeric] Current value, between 0 and max
    # @param max [Numeric] Maximum value
    # @param label [String] Visible label shown above the bar, linked with aria-labelledby
    # @param aria_label [String] Accessible name when there is no visible label
    # @param value_text [String] Human-readable value ("7.2 GB of 10 GB"), shown and used as aria-valuetext
    # @param show_value [Boolean] Show the value next to the label
    # @param size [Symbol] :sm, :md or :lg
    # @param variant [Symbol] :default, :success, :warning or :danger
    # @param id [String] ID of the progress bar (the label gets "#{id}-label")
    # @param classes [String] Additional CSS classes for the outer element
    def initialize(value:, max: 100, label: nil, aria_label: nil, value_text: nil, show_value: true,
                   size: :md, variant: :default, id: nil, classes: nil)
      super()
      @value = value
      @max = max
      @label = label.presence
      @aria_label = aria_label
      @value_text = value_text.presence
      @show_value = show_value
      @size = SIZES.key?(size.to_s.to_sym) ? size.to_s.to_sym : :md
      @variant = VARIANTS.key?(variant.to_s.to_sym) ? variant.to_s.to_sym : :default
      @id = id.presence || "progress-#{SecureRandom.hex(4)}"
      @classes = classes
    end

    def label? = !@label.nil?

    def label_id = "#{@id}-label"

    def display_value = @value_text || "#{percentage}%"

    def percentage
      return 0 unless @max.to_f.positive?

      percent = (@value.to_f / @max * 100).clamp(0, 100).round(1)
      (percent % 1).zero? ? percent.to_i : percent
    end

    def track_classes
      ["#{SIZES[@size]} w-full overflow-hidden rounded-full", VARIANTS[@variant][:track], (@classes unless label?)].compact.join(" ")
    end

    def indicator_classes
      indicator = VARIANTS[@variant][:indicator]
      "h-full transition-[width] duration-500 ease-out motion-reduce:transition-none #{indicator}"
    end

    def bar_attributes
      {
        id: @id,
        role: "progressbar",
        class: track_classes,
        aria: {
          label: (@aria_label unless label?),
          labelledby: (label_id if label?),
          valuenow: @value,
          valuemin: 0,
          valuemax: @max,
          valuetext: @value_text
        }.compact
      }
    end
  end
end
