# frozen_string_literal: true

module Separator
  # A horizontal rule, a vertical divider, or a line with a label. CSS only.
  #
  #   <%= render Separator::Component.new(classes: "my-4") %>
  #   <%= render Separator::Component.new(orientation: :vertical, decorative: true, classes: "h-4") %>
  #   <%= render Separator::Component.new(label: "or continue with") %>
  #
  # - Horizontal separators render an <hr>, which has the separator role built in.
  # - Vertical separators render a <div role="separator" aria-orientation="vertical">. They stretch to the
  #   height of their flex row; add a height class (h-4) for inline text.
  # - Labeled separators keep the container role-free so the label stays readable. The lines are the
  #   ::before and ::after of a single element.
  # - decorative: true hides the separator from assistive tech (use it for lines between inline links).
  class Component < ViewComponent::Base
    ORIENTATIONS = %i[horizontal vertical].freeze
    VARIANTS = %i[default strong dashed dotted fade].freeze
    ALIGNS = %i[center start end].freeze

    HORIZONTAL_CLASSES = {
      default: "border-black/10 dark:border-white/10",
      strong: "border-neutral-300 dark:border-neutral-600",
      dashed: "border-dashed border-neutral-300 dark:border-neutral-600",
      dotted: "border-t-2 border-dotted border-neutral-300 dark:border-neutral-600",
      fade: "h-px border-0 bg-linear-to-r from-transparent via-black/20 to-transparent dark:via-white/25"
    }.freeze

    VERTICAL_BASE = "shrink-0 self-stretch"
    VERTICAL_CLASSES = {
      default: "border-l border-black/10 dark:border-white/10",
      strong: "border-l border-neutral-300 dark:border-neutral-600",
      dashed: "border-l border-dashed border-neutral-300 dark:border-neutral-600",
      dotted: "border-l-2 border-dotted border-neutral-300 dark:border-neutral-600",
      fade: "w-px bg-linear-to-b from-transparent via-black/20 to-transparent dark:via-white/25"
    }.freeze

    LABEL_BASE = "flex items-center gap-3 text-xs font-medium text-neutral-500 dark:text-neutral-400"
    # The line before the label (left). Written out in full so Tailwind can find every class.
    LINE_BEFORE_CLASSES = {
      default: "before:flex-1 before:border-t before:border-black/10 dark:before:border-white/10",
      strong: "before:flex-1 before:border-t before:border-neutral-300 dark:before:border-neutral-600",
      dashed: "before:flex-1 before:border-t before:border-dashed before:border-neutral-300 dark:before:border-neutral-600",
      dotted: "before:flex-1 before:border-t-2 before:border-dotted before:border-neutral-300 dark:before:border-neutral-600",
      fade: "before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:to-black/20 dark:before:to-white/25"
    }.freeze
    # The line after the label (right).
    LINE_AFTER_CLASSES = {
      default: "after:flex-1 after:border-t after:border-black/10 dark:after:border-white/10",
      strong: "after:flex-1 after:border-t after:border-neutral-300 dark:after:border-neutral-600",
      dashed: "after:flex-1 after:border-t after:border-dashed after:border-neutral-300 dark:after:border-neutral-600",
      dotted: "after:flex-1 after:border-t-2 after:border-dotted after:border-neutral-300 dark:after:border-neutral-600",
      fade: "after:h-px after:flex-1 after:bg-linear-to-l after:from-transparent after:to-black/20 dark:after:to-white/25"
    }.freeze

    # @param orientation [Symbol] :horizontal (default) or :vertical
    # @param variant [Symbol] :default, :strong, :dashed, :dotted or :fade
    # @param label [String] Text in the middle of a horizontal line. A block works too (pills, icons).
    # @param align [Symbol] Label position: :center (default), :start or :end
    # @param decorative [Boolean] Hide the separator from assistive tech (aria-hidden)
    # @param classes [String] Extra classes: spacing (my-4), height (h-4), width (flex-1)…
    # @param html [Hash] Extra attributes (id, data, role, aria…). They override the defaults.
    def initialize(orientation: :horizontal, variant: :default, label: nil, align: :center, decorative: false, classes: nil, html: {})
      super()
      @orientation = ORIENTATIONS.include?(orientation&.to_sym) ? orientation.to_sym : :horizontal
      @variant = VARIANTS.include?(variant&.to_sym) ? variant.to_sym : :default
      @label = label
      @align = ALIGNS.include?(align&.to_sym) ? align.to_sym : :center
      @decorative = decorative
      @classes = classes
      @html = html
    end

    def call
      if labeled?
        tag.div(label_content, **attributes)
      elsif vertical?
        tag.div(**attributes)
      else
        tag.hr(**attributes)
      end
    end

    private

    def vertical?
      @orientation == :vertical
    end

    def labeled?
      !vertical? && label_content.present?
    end

    def label_content
      @label_content ||= content.presence || @label
    end

    def attributes
      attrs = { class: separator_classes }
      if @decorative
        attrs[:aria] = { hidden: "true" }
      elsif vertical?
        attrs[:role] = "separator"
        attrs[:aria] = { orientation: "vertical" }
      end
      attrs.deep_merge(@html)
    end

    def separator_classes
      parts = if labeled?
                [LABEL_BASE, (LINE_BEFORE_CLASSES[@variant] unless @align == :start), (LINE_AFTER_CLASSES[@variant] unless @align == :end)]
              elsif vertical?
                [VERTICAL_BASE, VERTICAL_CLASSES[@variant]]
              else
                [HORIZONTAL_CLASSES[@variant]]
              end
      [*parts, @classes].compact_blank.join(" ")
    end
  end
end
