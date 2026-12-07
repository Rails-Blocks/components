# frozen_string_literal: true

module Rating
  # A star or heart rating: an input built on native radio buttons, or a read-only display.
  #
  #   <%= render Rating::Component.new(name: "review[score]", legend: "Rate this product", value: @review.score) %>
  #   <%= render Rating::Component.new(readonly: true, value: 4.3, show_value: true) %>
  #
  # The fill and the hover preview are CSS, so inputs work without JavaScript. The `rating` Stimulus
  # controller adds clearing (click the selected icon again, or Backspace) and the selection label.
  # Read-only ratings are plain HTML: one image for assistive tech (role="img" with an aria-label).
  class Component < ViewComponent::Base
    ICONS = {
      star: { noun: "star", path: "M10 2.1l2.29 5.34 5.79.53-4.37 3.84 1.29 5.67L10 14.5l-5 2.98 1.29-5.67-4.37-3.84 5.79-.53L10 2.1Z" },
      heart: { noun: "heart", path: "M10 16.9s-6.9-4.07-6.9-9.03A3.62 3.62 0 0 1 6.72 4.25c1.43 0 2.62.78 3.28 1.97a3.73 3.73 0 0 1 3.28-1.97 3.62 3.62 0 0 1 3.62 3.62c0 4.96-6.9 9.03-6.9 9.03Z" }
    }.freeze

    # icon: size of one icon. half: width of one half, and the shift that shows the right half.
    SIZES = {
      xs: { icon: "size-4", half: "w-2", shift: "-ml-2" },
      sm: { icon: "size-5", half: "w-2.5", shift: "-ml-2.5" },
      md: { icon: "size-6", half: "w-3", shift: "-ml-3" },
      lg: { icon: "size-7", half: "w-3.5", shift: "-ml-3.5" },
      xl: { icon: "size-8", half: "w-4", shift: "-ml-4" }
    }.freeze

    COLORS = {
      amber: "text-amber-400",
      yellow: "text-yellow-400",
      orange: "text-orange-500",
      rose: "text-rose-500",
      red: "text-red-500",
      neutral: "text-neutral-900 dark:text-white"
    }.freeze

    # Default fill color per icon.
    ICON_COLORS = { star: :amber, heart: :rose }.freeze

    EMPTY_COLOR = "text-neutral-300 dark:text-neutral-700"

    # Each icon fills up to the checked one, and up to the hovered one on hover.
    # The hover fill needs a hovered label (group-has-hover), not just the row (group-hover): the rounded corners
    # are left out of hit testing, so the row alone is hovered between two corners. The square ::before fills them.
    FILL = "[--star-fill:0] group-has-checked/rating:[--star-fill:1] peer-has-checked:[--star-fill:0] " \
           "group-has-hover/rating:[--star-fill:1]! peer-hover:[--star-fill:0]! before:absolute before:inset-0"
    FOCUS = "has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-neutral-600 " \
            "dark:has-focus-visible:outline-neutral-200"
    SCALE = "transition-transform duration-150 ease-out motion-safe:group-hover/star:scale-110 motion-safe:group-active/star:scale-105"

    ACTIONS = "click->rating#toggle keydown->rating#keydown change->rating#change"
    PREVIEW_ACTIONS = "mouseover->rating#preview mouseleave->rating#restore"

    SVG_ATTRIBUTES = { xmlns: "http://www.w3.org/2000/svg", width: "20", height: "20", viewBox: "0 0 20 20", fill: "currentColor",
                       stroke: "currentColor", 'stroke-width': "1.5", 'stroke-linejoin': "round", 'aria-hidden': "true" }.freeze

    attr_reader :icon_path, :icon_size, :half_width, :shift, :fill_color, :name, :legend, :placeholder, :options, :max

    # @param name [String] Input: name of the radios (e.g. "review[score]"). Required unless readonly
    # @param legend [String] Input: the question ("Rate this product"), rendered as the fieldset legend. Required unless readonly
    # @param value [Numeric, String] Input: the selected value (nil for none). Readonly: the average, like 4.3
    # @param readonly [Boolean] Renders a read-only display (role="img") instead of an input
    # @param max [Integer] Number of icons, 1 to 10
    # @param icon [Symbol] :star or :heart
    # @param size [Symbol] :xs (16px), :sm (20px), :md (24px), :lg (28px) or :xl (32px)
    # @param color [Symbol] Fill color: :amber, :yellow, :orange, :rose, :red or :neutral. Defaults to :amber for stars, :rose for hearts
    # @param half [Boolean] Input: half steps (0.5, 1, 1.5…), two radios per icon
    # @param clearable [Boolean] Input: clicking the selected icon again (or Backspace) clears the rating
    # @param labels [Array, Hash] Input: a name per option ("Terrible"…"Excellent"). An Array lists one per value in order, a Hash maps value => name
    # @param hide_legend [Boolean] Input: keeps the legend for screen readers only
    # @param show_selection [Boolean] Input: shows the name of the hovered or selected option next to the icons
    # @param placeholder [String] Input: text of the selection when nothing is selected
    # @param show_value [Boolean] Readonly: shows the value next to the icons
    # @param required [Boolean] Input: the form can't be submitted without a rating
    # @param disabled [Boolean] Input: disables every radio
    # @param classes [String] Extra classes for the root element
    # @param html [Hash] Extra attributes for the root element (id, data, aria…). A data: { action: } is added after the rating actions
    def initialize(name: nil, legend: nil, value: nil, readonly: false, max: 5, icon: :star, size: :md, color: nil, half: false,
                   clearable: true, labels: nil, hide_legend: false, show_selection: false, placeholder: "No rating",
                   show_value: false, required: false, disabled: false, classes: nil, html: {})
      super()
      icon = pick(:icon, icon, ICONS.keys)
      size = pick(:size, size, SIZES.keys)
      color = pick(:color, color || ICON_COLORS[icon], COLORS.keys)
      raise ArgumentError, "max must be an Integer from 1 to 10" unless max.is_a?(Integer) && max.between?(1, 10)

      @readonly = readonly ? true : false
      @max = max
      @half = half ? true : false
      @icon_path = ICONS[icon][:path]
      @noun = ICONS[icon][:noun]
      @icon_size = SIZES[size][:icon]
      @half_width = SIZES[size][:half]
      @shift = SIZES[size][:shift]
      @fill_color = COLORS[color]
      @classes = classes
      @html = html
      @show_value = show_value

      if @readonly
        @value = Float(value.to_s, exception: false)
        raise ArgumentError, "value must be a number for a readonly rating" unless @value

        @value = @value.clamp(0, max)
      else
        raise ArgumentError, "name is required for a rating input" if name.blank?
        raise ArgumentError, "legend is required for a rating input (use hide_legend: true to hide it)" if legend.blank?

        @name = name
        @legend = legend
        @hide_legend = hide_legend
        @clearable = clearable
        @show_selection = show_selection
        @placeholder = placeholder
        @required = required
        @disabled = disabled
        @selected = Float(value.to_s, exception: false)
        @options = build_options(labels)
      end
    end

    def readonly?
      @readonly
    end

    def half?
      @half
    end

    def hide_legend?
      @hide_legend
    end

    def show_selection?
      @show_selection
    end

    # ---- Input ----------------------------------------------------------------

    def fieldset_attributes
      data = { controller: "rating" }
      data[:rating_clearable_value] = "false" unless @clearable
      data[:rating_placeholder_value] = @placeholder if @show_selection
      extra_data = (@html[:data] || {}).dup
      # Extra actions run after the rating actions, they don't replace them.
      data[:action] = [ACTIONS, (PREVIEW_ACTIONS if @show_selection), extra_data.delete(:action)].compact.join(" ")

      @html.merge(
        disabled: @disabled || nil,
        class: [("disabled:pointer-events-none disabled:opacity-50" if @disabled), @classes, @html[:class]].compact.join(" ").presence,
        data: data.merge(extra_data)
      ).compact
    end

    def radio_attributes(option)
      {
        type: "radio", name: @name, value: option[:value], class: "sr-only",
        checked: option[:checked] || nil, required: @required || nil,
        data: (option[:label] ? { rating_label: option[:label] } : {})
      }.compact
    end

    def label_classes(option)
      if @half
        side = option[:left] ? "rounded-l-md pl-0.5" : "rounded-r-md pr-0.5"
        "peer relative cursor-pointer py-0.5 #{side} #{FILL} #{FOCUS}"
      else
        "peer group/star relative cursor-pointer rounded-md p-0.5 #{FILL} #{FOCUS}"
      end
    end

    def input_svg_classes(option)
      return [icon_size, (shift unless option[:left])].compact.join(" ") if @half

      "#{icon_size} #{SCALE}"
    end

    # Text of the selection label on page load: the selected option, or the placeholder.
    def selection_text
      selected = @options.find { |option| option[:checked] }
      selected ? (selected[:label] || selected[:text]) : @placeholder
    end

    # ---- Readonly -------------------------------------------------------------

    def display_value
      format("%.1f", @value)
    end

    def wrapped?
      @show_value || content.present?
    end

    def show_value?
      @show_value
    end

    def wrapper_attributes
      @html.merge(class: ["flex items-center gap-2", @classes, @html[:class]].compact.join(" "))
    end

    def stars_attributes
      attributes = { role: "img", aria: { label: "Rated #{display_value} out of #{@max}" }, class: "flex gap-0.5" }
      return attributes if wrapped?

      @html.merge(attributes).merge(
        class: ["flex gap-0.5", @classes, @html[:class]].compact.join(" "),
        aria: attributes[:aria].merge(@html[:aria] || {})
      )
    end

    # Width of the filled copy of each icon, in percent.
    def fill_widths
      (0...@max).map { |index| ((@value - index).clamp(0, 1) * 100).round }
    end

    def empty_color
      EMPTY_COLOR
    end

    def svg_attributes
      SVG_ATTRIBUTES
    end

    private

    def pick(option, given, allowed)
      symbol = given.to_s.to_sym
      raise ArgumentError, "#{option} must be one of #{allowed.join(', ')}" unless allowed.include?(symbol)

      symbol
    end

    def build_options(labels)
      steps = @half ? (1..(@max * 2)).map { |step| Rational(step, 2) } : (1..@max).map(&:to_r)
      if labels.is_a?(Array) && labels.size != steps.size
        raise ArgumentError, "labels must have #{steps.size} entries (one per value), got #{labels.size}"
      end

      steps.each_with_index.map do |number, index|
        whole = number.denominator == 1
        value = whole ? number.to_i.to_s : number.to_f.to_s
        key = whole ? number.to_i : number.to_f
        label = labels.is_a?(Array) ? labels[index] : label_for(labels, key, value)
        label = label.presence&.to_s
        text = "#{value} #{@noun.pluralize(number == 1 ? 1 : 2)}"
        { value: value, label: label, text: label ? "#{text}, #{label}" : text,
          checked: !@selected.nil? && (@selected - number).abs < 0.001, left: @half && !whole }
      end
    end

    # Hash labels can use numbers, strings or symbols as keys: { 1 => "Bad" }, { "2.5" => "Okay" }.
    def label_for(labels, number, value)
      return nil if labels.nil?
      raise ArgumentError, "labels must be an Array or a Hash" unless labels.respond_to?(:key?)

      [number, value, value.to_sym].each { |key| return labels[key] if labels.key?(key) }
      nil
    end
  end
end
